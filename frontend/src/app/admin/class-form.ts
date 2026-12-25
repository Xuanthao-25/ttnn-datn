import { Component, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { MatButton, MatIconButton } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIcon } from '@angular/material/icon';
import { MatInput } from '@angular/material/input';
import { MatSnackBar } from '@angular/material/snack-bar';
import { ApiError } from '../core/api-error';
import { ApiService } from '../core/api.service';
import { ClassItem, ClassMode, Schedule, Teacher } from '../core/models';
import { DialogFrame } from '../shared/dialog-frame';
import { MODE_LABELS } from '../shared/labels';
import { clearServerErrors, showServerErrors } from '../shared/server-errors';
import { TOAST } from '../shared/toast';
import { matches, trim } from '../shared/validators';
import { WEEKDAYS, weekdayName } from '../shared/weekly-schedule';
import { ClassLookups } from './class-lookups';

export interface ClassFormData {
  /** Có thì là sửa lớp, không có thì là thêm lớp. */
  item?: ClassItem;
  lookups: ClassLookups;
}

const MAX_SCHEDULES = 14;

/** Giờ dạng HH:mm nên so sánh chuỗi là đúng thứ tự thời gian. */
const timeOrder = (group: AbstractControl): ValidationErrors | null => {
  const { startTime, endTime } = group.value;
  return startTime && endTime && startTime < endTime ? null : { time: true };
};

/** Hai buổi cùng thứ không được giao giờ; tan 19:30 và học tiếp 19:30 là hợp lệ. */
const noOverlap = (array: AbstractControl): ValidationErrors | null => {
  const rows = array.value as { weekday: string; startTime: string; endTime: string }[];
  const clash = rows.some((a, i) =>
    rows
      .slice(i + 1)
      .some((b) => a.weekday === b.weekday && a.startTime < b.endTime && b.startTime < a.endTime),
  );
  return clash ? { overlap: true } : null;
};

/** Thêm lớp (API-19) và sửa lớp (API-20). Lỗi nghiệp vụ của Backend hiện ngay dưới ô liên quan. */
@Component({
  selector: 'app-class-form',
  imports: [
    DialogFrame,
    MatButton,
    MatFormFieldModule,
    MatIcon,
    MatIconButton,
    MatInput,
    ReactiveFormsModule,
  ],
  templateUrl: './class-form.html',
  styleUrl: './class-form.scss',
})
export class ClassForm {
  private readonly api = inject(ApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly snackBar = inject(MatSnackBar);
  protected readonly ref = inject<MatDialogRef<ClassForm, boolean>>(MatDialogRef);
  private readonly data = inject<ClassFormData>(MAT_DIALOG_DATA);
  protected readonly item = this.data.item;

  protected readonly saving = signal(false);
  protected readonly submitted = signal(false);
  protected readonly error = signal('');

  protected readonly form = this.fb.group({
    courseId: [String(this.item?.courseId ?? ''), Validators.required],
    teacherId: [String(this.item?.teacherId ?? '')],
    code: [this.item?.code ?? '', matches(/^.{1,30}$/, trim)],
    mode: [this.item?.mode ?? ('OFFLINE' as ClassMode)],
    campus: [this.item?.campus ?? '', matches(/^.{1,100}$/, trim)],
    startDate: [this.item?.startDate ?? '', Validators.required],
    maxStudents: [
      this.item?.maxStudents ?? 20,
      [Validators.required, Validators.min(1), Validators.pattern(/^\d{1,9}$/)],
    ],
    schedules: this.fb.array(
      (this.item?.schedules ?? [{ weekday: 2, startTime: '', endTime: '' }]).map((s) =>
        this.scheduleGroup(s),
      ),
      [Validators.required, noOverlap],
    ),
  });
  protected readonly schedules = this.form.controls.schedules;

  /** Chỉ chọn khóa đang hiện và giáo viên đang hoạt động; giá trị cũ của lớp vẫn giữ để không mất. */
  protected readonly courses = this.data.lookups.courses.filter(
    (c) => c.isActive || c.id === this.item?.courseId,
  );
  protected readonly teachers = this.data.lookups.teachers.filter(
    (t) => t.isActive || t.id === this.item?.teacherId,
  );
  protected readonly modes = Object.entries(MODE_LABELS).map(([value, label]) => ({
    value,
    label,
  }));
  protected readonly weekdays = WEEKDAYS.map((value) => ({ value, label: weekdayName(value) }));
  protected readonly maxSchedules = MAX_SCHEDULES;

  constructor() {
    this.toggleCampus();
    this.form.controls.mode.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.toggleCampus());
    this.form.valueChanges.pipe(takeUntilDestroyed()).subscribe(() => {
      clearServerErrors(this.form);
      this.error.set('');
      this.ref.disableClose = true; // đang nhập dở thì không đóng khi lỡ bấm ra ngoài
    });
  }

  protected teacherLabel(teacher: Teacher): string {
    const languages = this.data.lookups.languages
      .filter((l) => teacher.languageIds.includes(l.id))
      .map((l) => l.name);
    const name = teacher.isActive ? teacher.fullName : `${teacher.fullName} (ngừng hoạt động)`;
    return languages.length ? `${name} · ${languages.join(', ')}` : name;
  }

  /** Buổi mới lấy giờ của buổi cuối và thứ kế tiếp, vì các buổi thường cùng giờ. */
  protected addSchedule(): void {
    const last = this.schedules.at(-1)?.getRawValue();
    this.schedules.push(
      this.scheduleGroup({
        weekday: last ? Math.min(Number(last.weekday) + 1, 8) : 2,
        startTime: last?.startTime ?? '',
        endTime: last?.endTime ?? '',
      }),
    );
  }

  protected submit(): void {
    if (this.saving()) return;
    this.submitted.set(true);
    clearServerErrors(this.form);
    if (this.form.invalid) return;
    this.error.set('');
    this.setSaving(true);

    const value = this.form.getRawValue();
    const body = {
      courseId: Number(value.courseId),
      teacherId: value.teacherId ? Number(value.teacherId) : null,
      mode: value.mode,
      campus: value.mode === 'OFFLINE' ? value.campus.trim() : null,
      startDate: value.startDate,
      maxStudents: Number(value.maxStudents),
      schedules: value.schedules.map((s) => ({ ...s, weekday: Number(s.weekday) })),
    };
    const request = this.item
      ? this.api.patch<ClassItem>(`/classes/${this.item.id}`, body)
      : this.api.post<ClassItem>('/classes', { ...body, code: value.code.trim().toUpperCase() });
    request.subscribe({
      next: () => {
        this.snackBar.open(this.item ? 'Đã lưu lớp học.' : 'Đã thêm lớp học.', undefined, TOAST);
        this.ref.close(true);
      },
      error: (err: ApiError) => {
        this.setSaving(false);
        this.error.set(showServerErrors(this.form, err, { DUPLICATE_VALUE: 'Mã lớp đã tồn tại.' }));
      },
    });
  }

  private scheduleGroup(s: Schedule) {
    return this.fb.group(
      { weekday: String(s.weekday), startTime: s.startTime, endTime: s.endTime },
      { validators: timeOrder },
    );
  }

  /** Lớp trực tuyến không có cơ sở; tắt ô thì ô đó không bị kiểm tra. */
  private toggleCampus(): void {
    const { mode, campus } = this.form.controls;
    if (mode.value === 'OFFLINE') campus.enable({ emitEvent: false });
    else campus.disable({ emitEvent: false });
  }

  private setSaving(saving: boolean): void {
    this.saving.set(saving);
    this.ref.disableClose = true;
  }
}
