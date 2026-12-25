import { Clipboard } from '@angular/cdk/clipboard';
import { Component, ElementRef, computed, effect, inject, signal, viewChild } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButton } from '@angular/material/button';
import { MatCheckbox } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { ApiError } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { ClassItem, EligibilityResult, Page, Registration, Student } from '../core/models';
import { VnTimePipe } from '../shared/labels';
import { PageHeader } from '../shared/page-header';
import { localPhone, matches, phoneValidator } from '../shared/phone';
import { TOAST } from '../shared/toast';

const trim = (value: string) => value.trim();

/** Tạo phiếu tại quầy: chọn lớp và SĐT, kiểm tra điều kiện (API-31), nhập thông tin rồi tạo (API-35). */
@Component({
  selector: 'app-registration-create',
  imports: [
    MatButton,
    MatCheckbox,
    MatFormFieldModule,
    MatIcon,
    MatInput,
    PageHeader,
    ReactiveFormsModule,
    RouterLink,
    VnTimePipe,
  ],
  templateUrl: './registration-create.html',
  styleUrl: './registration-create.scss',
})
export class RegistrationCreate {
  private readonly api = inject(ApiService);
  private readonly snackBar = inject(MatSnackBar);
  private readonly clipboard = inject(Clipboard);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly heading = viewChild<ElementRef<HTMLElement>>('heading');

  protected readonly steps = ['Chọn lớp', 'Điều kiện', 'Thông tin'];
  protected readonly step = signal(1);
  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal<ApiError | null>(null);
  protected readonly created = signal<Registration | null>(null);

  protected readonly pick = this.fb.group({
    classId: ['', Validators.required],
    phone: ['', phoneValidator],
  });
  protected readonly info = this.fb.group({
    fullName: ['', matches(/^.{2,100}$/, trim)],
    email: ['', matches(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, trim)],
    verified: [false, Validators.requiredTrue],
  });

  protected readonly classes = rxResource({
    stream: () => this.api.getAll<ClassItem>('/classes', { status: 'OPEN' }),
  });

  /** Lớp và SĐT đang kiểm tra. Mỗi lần gán đối tượng mới là một lần kiểm tra lại. */
  protected readonly target = signal<{ classId: number; phone: string } | undefined>(undefined);
  protected readonly check = rxResource({
    params: () => this.target(),
    stream: ({ params }) =>
      forkJoin({
        // Không đặt isPublic: phải gửi token thì Backend mới dùng studentPhone để phát hiện đăng ký trùng
        result: this.api.post<EligibilityResult>('/registrations/check-eligibility', {
          classId: params.classId,
          studentPhone: params.phone,
        }),
        student: this.findStudent(params.phone),
      }),
  });
  protected readonly className = computed(() => {
    const id = this.target()?.classId;
    const classes = this.classes.hasValue() ? this.classes.value() : [];
    return classes.find((c) => c.id === id)?.code ?? '';
  });
  /** SĐT đã dùng để điền sẵn bước 3; quay lại với cùng SĐT thì giữ nội dung đang nhập. */
  private filledFor = '';

  constructor() {
    // Chuyển bước thì đưa con trỏ về tiêu đề mới, để trình đọc màn hình đọc tiếp đúng chỗ
    effect(() => {
      const heading = this.heading();
      if (this.step() > 1 || this.created()) heading?.nativeElement.focus();
    });
  }

  protected classLabel(c: ClassItem): string {
    return `${c.code} · ${c.isFull ? 'Đủ chỗ' : `Còn ${c.availableSeats} chỗ`}`;
  }

  /** Bước 1 sang bước 2. */
  protected checkSelected(): void {
    if (this.pick.invalid) return;
    this.runCheck(Number(this.pick.getRawValue().classId));
  }

  /** Dùng cho cả lớp thay thế (học viên có thể đã đăng ký lớp đó) và khi kiểm tra lại. */
  protected runCheck(classId: number): void {
    this.pick.controls.classId.setValue(String(classId));
    this.error.set(null);
    this.target.set({ classId, phone: localPhone(this.pick.getRawValue().phone) });
    this.step.set(2);
  }

  protected backToPick(): void {
    this.target.set(undefined); // bỏ yêu cầu kiểm tra còn dở
    this.step.set(1);
  }

  /** Bước 2 sang bước 3, điền sẵn nếu SĐT đã có hồ sơ. */
  protected enterInfo(): void {
    if (!this.check.hasValue()) return;
    const { phone } = this.target()!;
    if (this.filledFor !== phone) {
      const { student } = this.check.value();
      this.info.reset({ fullName: student?.fullName ?? '', email: student?.email ?? '' });
      this.filledFor = phone;
    }
    this.info.controls.verified.reset();
    this.submitted.set(false);
    this.step.set(3);
  }

  protected create(): void {
    this.submitted.set(true);
    const target = this.target();
    if (this.saving() || this.info.invalid || !target) return;
    this.saving.set(true);
    this.error.set(null);
    const { fullName, email } = this.info.getRawValue();
    const student = { fullName: fullName.trim(), phone: target.phone, email: email.trim() };
    this.api.post<Registration>('/registrations', { classId: target.classId, student }).subscribe({
      next: (registration) => {
        this.saving.set(false);
        this.created.set(registration);
      },
      error: (err: ApiError) => {
        this.saving.set(false);
        this.error.set(err);
      },
    });
  }

  /** Dữ liệu nhập sai thì sửa ngay tại bước 3; các lỗi khác cần kiểm tra lại điều kiện. */
  protected needsRecheck(error: ApiError): boolean {
    return error.status !== 400 && error.status !== 422;
  }

  protected copy(code: string): void {
    const message = this.clipboard.copy(code)
      ? 'Đã sao chép mã phiếu.'
      : 'Không sao chép được. Bạn hãy chọn mã phiếu để sao chép.';
    this.snackBar.open(message, undefined, TOAST);
  }

  protected startOver(): void {
    this.created.set(null);
    this.filledFor = '';
    this.pick.reset();
    this.info.reset();
    this.classes.reload(); // số chỗ còn đã đổi
    this.backToPick();
  }

  /** Hồ sơ theo SĐT (API-23), chỉ để điền sẵn nên lỗi thì bỏ qua. */
  private findStudent(phone: string) {
    return this.api.get<Page<Student>>('/students', { params: { q: phone } }).pipe(
      map((page) => page.items.find((s) => s.phone === phone) ?? null),
      catchError(() => of(null)),
    );
  }
}
