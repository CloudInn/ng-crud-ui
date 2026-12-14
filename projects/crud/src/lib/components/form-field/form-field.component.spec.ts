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

  it('fills another field from this field\'s value as it changes', () => {
    render({ type: 'text', updates: { field: 'gl_period', value: (value: string) => value.toUpperCase() } }, '');
    fixture.componentInstance.formGroup.addControl('gl_period', new UntypedFormControl(''));
    fixture.componentInstance.ngOnChanges({});

    fixture.componentInstance.formGroup.controls['posting_date'].setValue('dec');

    expect(fixture.componentInstance.formGroup.controls['gl_period'].value).toBe('DEC');
  });

  it('shows a text field required error on the error line under the field', () => {
    render({ type: 'text' }, '');
    fixture.componentInstance.formGroup.controls['posting_date'].setErrors({ required: true });
    fixture.componentInstance.formGroup.controls['posting_date'].markAsTouched();
    fixture.componentInstance.mode = 'edit';
    fixture.detectChanges();

    const error = fixture.nativeElement.querySelector('#posting_date-required-error');
    expect(error.closest('.mat-mdc-form-field-subscript-wrapper')).not.toBeNull();
  });
});
