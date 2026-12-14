import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { EMPTY } from 'rxjs';

import { ForeignKeyFieldComponent } from './foreign-key-field.component';

describe('ForeignKeyFieldComponent syncControlState', () => {
  let field: ForeignKeyFieldComponent;
  let outer: UntypedFormControl;

  beforeEach(() => {
    outer = new UntypedFormControl(null);
    field = new ForeignKeyFieldComponent({ fetch: () => EMPTY } as any, null);
    field.formGroup = new UntypedFormGroup({ account: outer });
    field.config = { name: 'account', label: 'Account', syncControlState: true, control: { metadata: { api: '/accounts' } } } as any;
    field.ngOnChanges();
  });

  it('marks the form changed when the user picks or clears an account, not when it loads', () => {
    expect(outer.dirty).toBeFalse();

    field.selectOption({ id: 5 });

    expect(outer.dirty).toBeTrue();
    outer.markAsPristine();

    field._underlyingCtrl.setValue('');

    expect(outer.dirty).toBeTrue();
  });

  it('shows a server error set on the outer control after the first render', () => {
    outer.setErrors({ server: 'Choose an account.' });

    expect(field._underlyingCtrl.getError('server')).toBe('Choose an account.');
    expect(field._underlyingCtrl.touched).toBeTrue();
  });

  it('shows a required error once Save marks the empty outer control touched', () => {
    outer.setErrors({ required: true });

    outer.markAsTouched();

    expect(field._underlyingCtrl.hasError('required')).toBeTrue();
    expect(field._underlyingCtrl.touched).toBeTrue();
  });

  it('clears the error when the outer control becomes valid', () => {
    outer.setErrors({ server: 'Choose an account.' });
    outer.setValue(5);

    expect(field._underlyingCtrl.errors).toBeNull();
  });

  it('follows the outer control once per change even when ngOnChanges runs again', () => {
    field.ngOnChanges();
    spyOn(field._underlyingCtrl, 'setErrors');

    outer.setErrors({ server: 'x' });

    expect(field._underlyingCtrl.setErrors).toHaveBeenCalledTimes(1);
  });

  it('stops following the outer control once destroyed', () => {
    field.ngOnDestroy();

    outer.setErrors({ server: 'x' });

    expect(field._underlyingCtrl.errors).toBeNull();
  });

  it('disables the inner control while the outer control is disabled', () => {
    outer.disable();

    expect(field._underlyingCtrl.disabled).toBeTrue();

    outer.enable();

    expect(field._underlyingCtrl.enabled).toBeTrue();
  });

  it('starts disabled when the form group was disabled before the field rendered', () => {
    const disabledOuter = new UntypedFormControl({ value: 5, disabled: true });
    field.formGroup = new UntypedFormGroup({ account: disabledOuter });
    field.ngOnChanges();

    expect(field._underlyingCtrl.disabled).toBeTrue();
  });

  it('enables the inner control when a fresh enabled form group replaces a disabled one', () => {
    outer.disable();
    field.formGroup = new UntypedFormGroup({ account: new UntypedFormControl(5) });
    field.ngOnChanges();

    expect(field._underlyingCtrl.enabled).toBeTrue();
  });

  it('clears the inner text when the outer value is null', () => {
    field._underlyingCtrl.setValue('S220 F&B covers');
    field.hasValue = true;
    field.ngOnChanges();

    expect(field._underlyingCtrl.value).toBeNull();
    expect(field.hasValue).toBeFalse();
  });

  it('shows an account set on the outer control from outside the field', () => {
    field.selectOption({ id: 5, name: 'Nov' });

    outer.setValue({ id: 6, name: 'Dec' });

    expect(field._underlyingCtrl.value).toEqual({ id: 6, name: 'Dec' });
    expect(field.hasValue).toBeTrue();

    outer.setValue(null);

    expect(field._underlyingCtrl.value).toBeNull();
    expect(field.hasValue).toBeFalse();
  });

  it('keeps the picked account shown when the field stores its id', () => {
    field.config.resolveValueFrom = 'id';
    field._underlyingCtrl.setValue({ id: 5, name: 'Nov' }, { emitEvent: false });

    field.selectOption({ id: 5, name: 'Nov' });

    expect(outer.value).toBe(5);
    expect(field._underlyingCtrl.value).toEqual({ id: 5, name: 'Nov' });
  });

  it('follows the disabled state but not the errors without the flag', () => {
    const plainOuter = new UntypedFormControl(null);
    const plain = new ForeignKeyFieldComponent({ fetch: () => EMPTY } as any, null);
    plain.formGroup = new UntypedFormGroup({ account: plainOuter });
    plain.config = { ...field.config, syncControlState: false };
    plain.ngOnChanges();

    plainOuter.setErrors({ server: 'x' });
    plainOuter.disable();

    expect(plain._underlyingCtrl.errors).toBeNull();
    expect(plain._underlyingCtrl.disabled).toBeTrue();
  });

  it('does not open the search dialog while disabled', () => {
    const dialog = { open: jasmine.createSpy('open') };
    (field as any).dialog = dialog;
    outer.disable();

    field.openListingDialog(new Event('click'));

    expect(dialog.open).not.toHaveBeenCalled();
  });
});
