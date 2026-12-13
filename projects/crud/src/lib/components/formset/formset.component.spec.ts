import { UntypedFormArray, UntypedFormControl, UntypedFormGroup } from '@angular/forms';

import { FormService } from '../../services/form.service';
import { FormsetComponent } from './formset.component';

describe('FormsetComponent changes', () => {
  it('marks the form changed when a line is added or deleted', () => {
    const formGroup = new UntypedFormGroup({
      lines: new UntypedFormArray([new UntypedFormGroup({ quantity: new UntypedFormControl(1) })]),
    });
    const formset = new FormsetComponent(new FormService());
    formset.formGroup = formGroup;
    formset.config = {
      name: 'lines', label: 'Lines', type: 'formset',
      control: { fields: [{ name: 'quantity', label: 'Quantity', type: 'number', isEditable: true }] },
    } as any;
    formset.ngOnChanges({});

    formset.addForm();

    expect(formGroup.dirty).toBeTrue();
    formGroup.markAsPristine();

    formset.delete(0);

    expect(formGroup.dirty).toBeTrue();
  });
});
