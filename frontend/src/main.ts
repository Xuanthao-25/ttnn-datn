import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { App } from './app/app';
import { revealIconsWhenLoaded } from './app/core/icon-font';

revealIconsWhenLoaded();
bootstrapApplication(App, appConfig).catch((err) => console.error(err));
