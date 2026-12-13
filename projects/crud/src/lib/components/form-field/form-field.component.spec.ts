import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { provideNativeDateAdapter } from '@angular/material/core';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { TranslateModule } from '@ngx-translate/core';

import { GetSelectorPipe } from '../pipes/get-selector.pipe';
import { FormFieldComponent } from './form-field.component';

describe('FormFieldComponent hint', () => {
  let fixture: ComponentFixture<FormFieldComponent>;

  function render(config: any, value: any) {
    fixture.componentInstance.formGroup = new UntypedFormGroup({ posting_date: new UntypedFormControl(value) });
    fixture.componentInstance.config = { name: 'posting_date', label: 'Date', ...config };
    fixture.detectChanges();
  }

  function hintText(): string {
    return fixture.nativeElement.querySelector('mat-hint')?.textContent.trim() ?? '';
  }

  beforeEach(() => {
    TestBed.configureTestingModule({
      declarations: [FormFieldComponent, GetSelectorPipe],
      imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatDatepickerModule, NoopAnimationsModule, TranslateModule.forRoot()],
      providers: [provideNativeDateAdapter()],
    });
    fixture = TestBed.createComponent(FormFieldComponent);
  });

  it('shows the field hint for the current value', () => {
    render({ type: 'date', hint: (value: string) => 'Adds to ' + value }, '2026-11-22');

    expect(hintText()).toBe('Adds to 2026-11-22');
  });

  it('asks the field hint for an empty value too', () => {
    render({ type: 'number', hint: () => 'A note' }, 0);

    expect(hintText()).toBe('A note');
  });

  it('shows no hint for an empty value without a field hint', () => {
    render({ type: 'date' }, '');

    expect(hintText()).toBe('');
  });

  it('shows the field hint on a text field', () => {
    render({ type: 'text', hint: (value: string) => 'Adds to ' + value }, 'abc');

    expect(hintText()).toBe('Adds to abc');
  });
});
