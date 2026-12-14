import { NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormArray, UntypedFormControl, UntypedFormGroup, Validators } from '@angular/forms';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { DefaultUrlSerializer, Router } from '@angular/router';
import { TranslateModule } from '@ngx-translate/core';
import { EMPTY, of, Subject, throwError } from 'rxjs';

import { ApiService } from '../../services/api.service';
import { AttachmentsService } from '../../services/attachments.service';
import { ErrorHanlderService } from '../../services/error-hanlder.service';
import { FormService } from '../../services/form.service';
import { FormsetComponent } from '../formset/formset.component';
import { GetSelectorPipe } from '../pipes/get-selector.pipe';
import { SafePipe } from '../pipes/safe.pipe';
import { ModelFormComponent } from './model-form.component';

describe('ModelFormComponent _onSubmit', () => {
  let component: ModelFormComponent;
  let put$: Subject<any>;
  let api: jasmine.SpyObj<any>;

  beforeEach(() => {
    put$ = new Subject();
    api = jasmine.createSpyObj('ApiService', ['put', 'post']);
    api.put.and.returnValue(put$);
    component = Object.create(ModelFormComponent.prototype);
    Object.assign(component, {
      api,
      saving: false,
      disabled: false,
      mode: 'edit',
      id: 7,
      formGroup: new UntypedFormGroup({}),
      viewConfig: { metadata: { api: '/api/profile/', search_key: 'profile', default_filters: [] } },
    });
    spyOn(component, 'changeFieldsBeforeSending');
    spyOn(component, 'removeEmptyFormsets');
    spyOn(component, 'handlePostSubmit');
  });

  it('ignores a second submit while the first save is in flight', () => {
    component._onSubmit('saveAndEdit');
    component._onSubmit('save');

    expect(api.put).toHaveBeenCalledTimes(1);
  });

  it('allows a new submit once the previous save finished', () => {
    component._onSubmit('save');
    put$.next({ profile: { id: 7 } });
    component._onSubmit('save');

    expect(api.put).toHaveBeenCalledTimes(2);
  });

  it('allows a new submit after the previous save failed', () => {
    spyOn(component, 'displayError');
    component._onSubmit('save');
    put$.error({ error: {} });
    api.put.and.returnValue(new Subject());
    component._onSubmit('save');

    expect(api.put).toHaveBeenCalledTimes(2);
  });
});

describe('ModelFormComponent displayError', () => {
  let form: ModelFormComponent;

  beforeEach(() => {
    form = Object.create(ModelFormComponent.prototype);
    form.formErrors = [];
    form.controlsConfig = [
      { name: 'description', label: 'Description', type: 'text' },
      { name: 'kind', label: 'Kind', type: 'select' },
      {
        name: 'lines', label: 'Lines', type: 'formset',
        control: { fields: [{ name: 'quantity', label: 'Quantity', type: 'number' }, { name: 'unit', label: 'Unit', type: 'select' }] },
      } as any,
    ];
    form.formGroup = new UntypedFormGroup({
      description: new UntypedFormControl(''),
      kind: new UntypedFormControl(''),
      lines: new UntypedFormArray([
        new UntypedFormGroup({ quantity: new UntypedFormControl(1), unit: new UntypedFormControl('') }),
        new UntypedFormGroup({ quantity: new UntypedFormControl(2), unit: new UntypedFormControl('') }),
      ]),
    });
    (form as any).translate = { instant: (text: string) => text };
    form.viewConfig = { metadata: { showServerErrorsInForm: true } } as any;
    spyOn(form, 'openSnackBar');
  });

  it('puts a field error under its field and a line error on its row', () => {
    form.displayError({ description: ['Enter a description.'], lines: [{}, { quantity: ['Enter a number.'] }] });

    expect(form.formGroup.get('description').errors).toEqual({ server: 'Enter a description.' });
    expect(form.formGroup.get(['lines', 1, 'quantity']).errors).toEqual({ server: 'Enter a number.' });
    expect(form.formGroup.get(['lines', 0, 'quantity']).errors).toBeNull();
    expect(form.openSnackBar).not.toHaveBeenCalled();
  });

  it('lists messages without a field above the form', () => {
    form.displayError({ non_field_errors: ['Posted.'], lines: ['Add at least one line.'] });

    expect(form.formErrors).toEqual(['Posted.', 'Add at least one line.']);
    expect(form.openSnackBar).not.toHaveBeenCalled();
  });

  it('lists non_field_errors together with field errors', () => {
    form.displayError({ non_field_errors: ['Posted.'], description: ['Enter a description.'] });

    expect(form.formErrors).toEqual(['Posted.']);
    expect(form.formGroup.get('description').errors).toEqual({ server: 'Enter a description.' });
  });

  it('lists an unknown field key above the form', () => {
    form.displayError({ nothing: ['Bad.'] });

    expect(form.formErrors).toEqual(['Bad.']);
  });

  it('lists the error of a field that cannot show it, with its name', () => {
    form.displayError({ kind: ['Pick one.'], lines: [{ unit: ['Pick a unit.'] }] });

    expect(form.formErrors).toEqual(['kind : Pick one.', 'unit : Pick a unit.']);
    expect(form.formGroup.get('kind').errors).toBeNull();
  });

  it('puts a foreign-key error under the field only when the field follows its control state', () => {
    form.controlsConfig.push(
      { name: 'account', label: 'Account', type: 'foreignKey' } as any,
      { name: 'store', label: 'Store', type: 'foreignKey', syncControlState: true } as any,
    );
    form.formGroup.addControl('account', new UntypedFormControl(1));
    form.formGroup.addControl('store', new UntypedFormControl(2));

    form.displayError({ account: ['Pick an active account.'], store: ['Pick a store.'] });

    expect(form.formErrors).toEqual(['account : Pick an active account.']);
    expect(form.formGroup.get('account').errors).toBeNull();
    expect(form.formGroup.get('store').errors).toEqual({ server: 'Pick a store.' });
  });

  it('puts a line error on the row it came from when a blank row was not sent', () => {
    form.formGroup.setControl('lines', new UntypedFormArray([
      new UntypedFormGroup({ quantity: new UntypedFormControl(null), unit: new UntypedFormControl('') }),
      new UntypedFormGroup({ quantity: new UntypedFormControl(2), unit: new UntypedFormControl('') }),
    ]));

    form.displayError({ lines: [{ quantity: ['Enter a whole number.'] }] });

    expect(form.formGroup.get(['lines', 1, 'quantity']).errors).toEqual({ server: 'Enter a whole number.' });
    expect(form.formGroup.get(['lines', 0, 'quantity']).errors).toBeNull();
  });

  it('lists a row error that has no matching row', () => {
    form.displayError({ lines: [{}, {}, { quantity: ['Enter a number.'] }] });

    expect(form.formErrors).toEqual(['2 : Enter a number.']);
  });

  it('does not throw on null values', () => {
    expect(() => form.displayError({ lines: null, description: [null] })).not.toThrow();
    expect(() => form.displayError({ lines: [null, { quantity: ['Enter a number.'] }] })).not.toThrow();
    expect(form.formGroup.get(['lines', 1, 'quantity']).errors).toEqual({ server: 'Enter a number.' });
  });

  it('replaces the listed messages of an earlier error', () => {
    form.displayError({ non_field_errors: ['One.'] });
    form.displayError({ non_field_errors: ['Two.'] });

    expect(form.formErrors).toEqual(['Two.']);
  });

  it('clears a server error when its field is edited', () => {
    form.displayError({ description: ['Enter a description.'] });
    form.formGroup.get('description').setValue('x');

    expect(form.formGroup.get('description').errors).toBeNull();
  });

  it('lists detail and error above the form together with field errors', () => {
    form.displayError({ detail: 'Locked.', error: 'Closed.', description: ['Enter a description.'] });

    expect(form.formErrors).toEqual(['Locked.', 'Closed.']);
    expect(form.formGroup.get('description').errors).toEqual({ server: 'Enter a description.' });
    expect(form.openSnackBar).not.toHaveBeenCalled();
  });

  it('still snackbars a body it cannot place', () => {
    form.displayError({ detail: 'x' });

    expect(form.openSnackBar).toHaveBeenCalledWith('x', 'error');
    expect(form.formErrors).toEqual([]);
  });

  it('snackbars a generic message when the error body is not an object', () => {
    ['<html>500</html>', null, undefined].forEach(body => {
      form.displayError(body);
    });

    expect(form.openSnackBar).toHaveBeenCalledTimes(3);
    expect(form.openSnackBar).toHaveBeenCalledWith('Something went wrong. Please try again.', 'error');
  });

  it('snackbars a field error without showServerErrorsInForm', () => {
    form.viewConfig = { metadata: {} } as any;

    form.displayError({ description: ['Enter a description.'] });

    expect(form.openSnackBar).toHaveBeenCalledWith('description : Enter a description.', 'error');
    expect(form.formGroup.get('description').errors).toBeNull();
    expect(form.formErrors).toEqual([]);
  });
});

describe('ModelFormComponent submit after a server error', () => {
  let form: ModelFormComponent;
  let api: jasmine.SpyObj<any>;

  beforeEach(() => {
    api = jasmine.createSpyObj('ApiService', ['put']);
    api.put.and.returnValue(new Subject());
    form = Object.create(ModelFormComponent.prototype);
    Object.assign(form, {
      api,
      saving: false,
      mode: 'edit',
      id: 7,
      formErrors: [],
      formsets: [],
      controlsConfig: [{ name: 'lines', label: 'Lines', type: 'formset', control: { fields: [{ name: 'quantity', label: 'Quantity', type: 'number' }] } }],
      formGroup: new UntypedFormGroup({
        lines: new UntypedFormArray([new UntypedFormGroup({ quantity: new UntypedFormControl(1) })]),
      }),
      viewConfig: { metadata: { api: '/api/voucher/', search_key: 'voucher', default_filters: [], showServerErrorsInForm: true } },
    });
    spyOn(form, 'changeFieldsBeforeSending');
    spyOn(form, 'removeEmptyFormsets');
    spyOn(form, 'openSnackBar');
  });

  it('posts again without editing the field the server complained about', () => {
    form.displayError({ lines: [{ quantity: ['Enter a number.'] }] });
    expect(form.formGroup.valid).toBeFalse();

    form._onSubmit('save');

    expect(api.put).toHaveBeenCalledTimes(1);
  });

  it('clears the listed messages on submit', () => {
    form.displayError({ non_field_errors: ['Posted.'] });

    form._onSubmit('save');

    expect(form.formErrors).toEqual([]);
  });
});

describe('ModelFormComponent formset rows on submit', () => {
  let form: ModelFormComponent;
  let api: jasmine.SpyObj<any>;

  beforeEach(() => {
    api = jasmine.createSpyObj('ApiService', ['put']);
    api.put.and.returnValue(new Subject());
    const controlsConfig: any[] = [{
      name: 'lines', label: 'Lines', type: 'formset',
      control: {
        fields: [
          { name: 'id', label: 'Id', type: 'number', isEditable: false },
          { name: 'account', label: 'Account', type: 'foreignKey', resolveValueFrom: 'id' },
          { name: 'on', label: 'On', type: 'date' },
          { name: 'quantity', label: 'Quantity', type: 'text' },
        ],
      },
    }];
    const lines = [{ id: 5, account: { id: 2, name: 'S220' }, on: new Date(2026, 0, 31), quantity: '1' }];
    form = Object.create(ModelFormComponent.prototype);
    Object.assign(form, {
      api,
      saving: false,
      mode: 'edit',
      id: 46,
      formErrors: [],
      formsets: controlsConfig,
      subFormsets: [],
      controlsConfig,
      formGroup: new FormService().update(controlsConfig, { lines }),
      viewConfig: { metadata: { api: '/api/x/', search_key: 'x', default_filters: [], convertFormsetRows: true } },
    });
  });

  it('sends each row with its id, the account id and the date as YYYY-MM-DD', () => {
    form._onSubmit('save');

    expect(api.put).toHaveBeenCalledWith('/api/x/46/', jasmine.objectContaining(
      { lines: [{ id: 5, account: 2, on: '2026-01-31', quantity: '1' }] }));
  });

  it('converts dates and foreign keys for sending without firing their value changes', () => {
    const row = (form.formGroup.get('lines') as UntypedFormArray).at(0);
    const changed: string[] = [];
    row.get('on').valueChanges.subscribe(() => changed.push('on'));
    row.get('account').valueChanges.subscribe(() => changed.push('account'));

    form._onSubmit('save');

    expect(changed).toEqual([]);
    expect(api.put.calls.mostRecent().args[1].lines[0]).toEqual(jasmine.objectContaining({ account: 2, on: '2026-01-31' }));
  });

  it('converts a multi-select foreign key in a row, not a top-level control of the same name', () => {
    const row = new UntypedFormGroup({ tags: new UntypedFormControl([{ id: 7 }, { id: 8 }]) });
    form.formGroup = new UntypedFormGroup({ tags: new UntypedFormControl([{ id: 1 }]) });

    form.checkForirgnKey({ name: 'tags', type: 'foreignKey_multiple', keyOnSearch: 'tags', resolveValueFrom: 'id' }, row);

    expect(row.get('tags').value).toEqual([7, 8]);
    expect(form.formGroup.get('tags').value).toEqual([{ id: 1 }]);
  });

  it('sends the rows as they are without convertFormsetRows', () => {
    form.viewConfig.metadata.convertFormsetRows = false;

    form._onSubmit('save');

    expect(api.put.calls.mostRecent().args[1].lines[0].account).toEqual({ id: 2, name: 'S220' });
  });
  it('saves without a fully blank row even when its fields are required', () => {
    (form.formGroup.get('lines') as UntypedFormArray).push(new UntypedFormGroup({
      id: new UntypedFormControl(null),
      account: new UntypedFormControl(null),
      on: new UntypedFormControl(null),
      quantity: new UntypedFormControl('', Validators.required),
    }));

    form._onSubmit('save');

    expect(api.put.calls.mostRecent().args[1].lines.length).toBe(1);
  });

  it('does not save a partly filled row that is missing a required field', () => {
    (form.formGroup.get('lines') as UntypedFormArray).push(new UntypedFormGroup({
      id: new UntypedFormControl(null),
      account: new UntypedFormControl(3),
      on: new UntypedFormControl(null),
      quantity: new UntypedFormControl('', Validators.required),
    }));
    spyOn(form, 'getFormErrors');

    form._onSubmit('save');

    expect(api.put).not.toHaveBeenCalled();
  });
});

describe('ModelFormComponent record actions and read-only', () => {
  let fixture: ComponentFixture<ModelFormComponent>;
  let api: jasmine.SpyObj<any>;
  let snackBar: jasmine.SpyObj<any>;
  let run: jasmine.Spy;
  let voucher: any;

  const buttons = () => Array.from(fixture.nativeElement.querySelectorAll('button')).map((button: any) => button.id || button.dataset.cy);
  const click = (selector: string) => {
    fixture.nativeElement.querySelector(selector).click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    voucher = { id: 7, description: 'D', posted: false, lines: [{ id: 1, quantity: '2' }] };
    api = jasmine.createSpyObj('ApiService', ['fetch']);
    api.fetch.and.callFake(() => of({ voucher }));
    snackBar = jasmine.createSpyObj('MatSnackBar', ['open']);
    run = jasmine.createSpy('run').and.returnValue(of({ message: 'Posted' }));
    TestBed.configureTestingModule({
      declarations: [ModelFormComponent, FormsetComponent, SafePipe, GetSelectorPipe],
      imports: [ReactiveFormsModule, TranslateModule.forRoot()],
      schemas: [NO_ERRORS_SCHEMA],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: MatSnackBar, useValue: snackBar },
        { provide: MatDialog, useValue: {} },
        { provide: MatDialogRef, useValue: {} },
        { provide: Router, useValue: { url: '/vouchers/7', navigate: jasmine.createSpy('navigate') } },
        { provide: AttachmentsService, useValue: {} },
        { provide: ErrorHanlderService, useValue: { getError: () => EMPTY } },
      ],
    });
    fixture = TestBed.createComponent(ModelFormComponent);
    fixture.componentInstance.id = 7;
    fixture.componentInstance.viewConfig = {
      title: 'Voucher',
      viewMode: 'form',
      controls: [
        { name: 'description', label: 'Description', type: 'text', isEditable: true },
        { name: 'lines', label: 'Lines', type: 'formset', control: { fields: [{ name: 'quantity', label: 'Quantity', type: 'text', isEditable: true }] } },
      ],
      metadata: {
        api: '/api/voucher/',
        search_key: 'voucher',
        isReadOnly: (record: any) => record.posted,
        showServerErrorsInForm: true,
        formActions: [
          { name: 'Post', run, action: 'run', isShown: (record: any) => !record.posted },
          { name: 'Unpost', run, action: 'run', isShown: (record: any) => record.posted },
          { name: 'Always', isShown: true },
          { name: 'Never', isShown: false },
        ],
      },
    } as any;
  });

  it('shows an action only when isShown(record) says so', () => {
    fixture.detectChanges();

    expect(buttons()).toContain('post');
    expect(buttons()).not.toContain('unpost');
    expect(buttons()).toContain('always');
    expect(buttons()).not.toContain('never');
  });

  it('runs a run action, stays on the page, reloads the record and snackbars its message', () => {
    fixture.detectChanges();
    voucher = { ...voucher, posted: true };

    click('[data-cy="post"]');

    expect(run).toHaveBeenCalledWith(jasmine.objectContaining({ id: 7, posted: false }));
    expect(api.fetch).toHaveBeenCalledTimes(2);
    expect(fixture.componentInstance.record.posted).toBeTrue();
    expect(snackBar.open).toHaveBeenCalledTimes(1);
    expect(snackBar.open).toHaveBeenCalledWith('Posted', '', jasmine.anything());
    expect(TestBed.inject(Router).navigate).not.toHaveBeenCalled();
    expect(buttons()).toContain('unpost');
    expect(buttons()).not.toContain('post');
  });

  it('ignores a second click on a run action while the first is running', () => {
    fixture.detectChanges();
    const form = fixture.componentInstance;
    const post = form.viewConfig.metadata.formActions[0];
    const pending = new Subject<any>();
    run.and.returnValue(pending);

    form.onAction(post);
    form.onAction(post);

    expect(run).toHaveBeenCalledTimes(1);
    expect(form.saving).toBeTrue();

    pending.next({});
    pending.complete();
    run.and.returnValue(of({}));
    form.onAction(post);

    expect(run).toHaveBeenCalledTimes(2);
    expect(form.saving).toBeFalse();
  });

  it('ignores a click on a run action until the record has reloaded', () => {
    fixture.detectChanges();
    const form = fixture.componentInstance;
    const post = form.viewConfig.metadata.formActions[0];
    const reload = new Subject<any>();
    api.fetch.and.returnValue(reload);

    form.onAction(post);
    form.onAction(post);

    expect(run).toHaveBeenCalledTimes(1);
    expect(form.saving).toBeTrue();

    reload.next({ voucher: { id: 7, posted: true } });

    expect(form.saving).toBeFalse();
  });

  it('unlocks the form when a run action ends without a result, such as a cancelled confirm', () => {
    fixture.detectChanges();
    const form = fixture.componentInstance;
    run.and.returnValue(EMPTY);

    form.onAction(form.viewConfig.metadata.formActions[0]);

    expect(form.saving).toBeFalse();
    expect(api.fetch).toHaveBeenCalledTimes(1);
  });

    it('shows a run action error with displayError', () => {
    fixture.detectChanges();
    run.and.returnValue(throwError({ error: { non_field_errors: ['Cannot post.'] } }));

    click('[data-cy="post"]');

    expect(fixture.componentInstance.formErrors).toEqual(['Cannot post.']);
    expect(fixture.nativeElement.querySelector('.err-container').textContent).toContain('Cannot post.');
    expect(api.fetch).toHaveBeenCalledTimes(1);
    expect(snackBar.open).not.toHaveBeenCalled();
  });

  it('disables the form, the formset add/delete and hides the save buttons when isReadOnly(record)', () => {
    voucher.posted = true;
    fixture.detectChanges();

    expect(fixture.componentInstance.formGroup.disabled).toBeTrue();
    expect(fixture.nativeElement.querySelector('.add_btn')).toBeNull();
    expect(fixture.nativeElement.querySelector('.delete_btn button')).toBeNull();
    ['save-btn', 'saveAndAdd-btn', 'saveAndEdit-btn'].forEach(id => expect(buttons()).not.toContain(id));
  });

  it('keeps an editable record editable', () => {
    fixture.detectChanges();

    expect(fixture.componentInstance.formGroup.enabled).toBeTrue();
    expect(fixture.nativeElement.querySelector('.add_btn')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.delete_btn button')).not.toBeNull();
    ['save-btn', 'saveAndAdd-btn', 'saveAndEdit-btn'].forEach(id => expect(buttons()).toContain(id));
  });

  it('makes the form editable again when the reloaded record is no longer read-only', () => {
    voucher.posted = true;
    fixture.detectChanges();
    voucher = { ...voucher, posted: false };

    click('[data-cy="unpost"]');

    expect(fixture.componentInstance.formGroup.enabled).toBeTrue();
    expect(fixture.nativeElement.querySelector('.add_btn')).not.toBeNull();
    expect(buttons()).toContain('save-btn');
  });

  it('disables a run action while the form has unsaved edits', () => {
    fixture.detectChanges();

    fixture.componentInstance.formGroup.get('description').markAsDirty();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[data-cy="post"]').disabled).toBeTrue();
    expect(fixture.nativeElement.querySelector('[data-cy="always"]').disabled).toBeFalse();
  });

  it('opens the add page read-only when canAdd is false', () => {
    fixture.componentInstance.id = 'add';
    fixture.componentInstance.viewConfig.metadata.canAdd = false;
    fixture.detectChanges();

    expect(fixture.componentInstance.formGroup.disabled).toBeTrue();
    ['save-btn', 'saveAndAdd-btn', 'saveAndEdit-btn'].forEach(id => expect(buttons()).not.toContain(id));
  });

  it('keeps the saved record', () => {
    const put$ = new Subject<any>();
    api.put = jasmine.createSpy('put').and.returnValue(put$);
    fixture.detectChanges();
    spyOn(fixture.componentInstance, 'handlePostSubmit');

    fixture.componentInstance._onSubmit('save');
    put$.next({ voucher: { id: 7, posted: true } });

    expect(fixture.componentInstance.record).toEqual({ id: 7, posted: true });
  });
});

describe('ModelFormComponent saved message in the URL', () => {
  let form: any;
  let router: { url: string; navigate: jasmine.Spy; parseUrl: (url: string) => any };

  function createForm(metadata: object, mode: string, query = ''): void {
    router = { url: `/vouchers/add${query}`, navigate: jasmine.createSpy('navigate'), parseUrl: url => new DefaultUrlSerializer().parse(url) };
    form = Object.create(ModelFormComponent.prototype);
    form.router = router;
    form.mode = mode;
    form.id = mode === 'create' ? 'add' : '7';
    form.formService = { create: () => new UntypedFormGroup({}) };
    form.translate = { instant: (text: string, params?: any) => params ? text.replace('{{label}}', params.label) : text };
    form.api = { fetch: () => EMPTY };
    form._snackBar = jasmine.createSpyObj('MatSnackBar', ['open']);
    form.viewConfig = { viewMode: 'form', controls: [], metadata: { label: 'Voucher', formActions: [], ...metadata } };
  }

  it('navigates to the list with ?saved=created after Save', () => {
    createForm({ savedMessageInUrl: true }, 'create');

    form.save();

    expect(router.navigate).toHaveBeenCalledWith(['/vouchers/'], { queryParams: { saved: 'created' } });
    expect(form._snackBar.open).not.toHaveBeenCalled();
  });

  it('navigates to the list with ?saved=updated after Save in edit mode', () => {
    createForm({ savedMessageInUrl: true }, 'edit');
    router.url = '/vouchers/7';

    form.save();

    expect(router.navigate).toHaveBeenCalledWith(['/vouchers/'], { queryParams: { saved: 'updated' } });
    expect(form._snackBar.open).not.toHaveBeenCalled();
  });

  it('carries the param on Save and add and on Save and edit of a new record', () => {
    createForm({ savedMessageInUrl: true }, 'edit');
    router.url = '/vouchers/7';
    form.saveAndAdd();
    expect(router.navigate).toHaveBeenCalledWith(['/vouchers/add'], { queryParams: { saved: 'updated' } });

    createForm({ savedMessageInUrl: true }, 'create');
    form.id = 9;
    form.saveAndEdit();
    expect(router.navigate).toHaveBeenCalledWith(['/vouchers//9'], { queryParams: { saved: 'created' } });
    expect(form._snackBar.open).not.toHaveBeenCalled();
  });

  it('Save and add from the add page stays on the add page and shows the message itself', () => {
    createForm({ savedMessageInUrl: true }, 'create');
    form.id = 9;

    form.saveAndAdd();

    expect(router.navigate).toHaveBeenCalledWith(['/vouchers/add'], undefined);
    expect(form._snackBar.open).toHaveBeenCalled();
  });

  it('Save and add from a record page goes to the add page', () => {
    createForm({}, 'edit');
    router.url = '/vouchers/7?tab=1';

    form.saveAndAdd();

    expect(router.navigate).toHaveBeenCalledWith(['/vouchers/add'], undefined);
  });

  it('keeps today\'s navigation and snackbar without the flag', () => {
    createForm({}, 'create');

    form.save();

    expect(router.navigate).toHaveBeenCalledWith(['/vouchers/'], undefined);
    expect(form._snackBar.open).toHaveBeenCalledWith('Your Voucher is created successfully', '', jasmine.anything());
  });

  function openPage(id: any, metadata: object, query: string): void {
    createForm(metadata, 'search', query);
    form.id = id;
    form.ngOnInit();
  }

  it('shows the saved snackbar when a page is opened with ?saved=updated, then drops the param', () => {
    openPage('add', { savedMessageInUrl: true }, '?saved=updated');

    expect(form._snackBar.open).toHaveBeenCalledWith('Your Voucher is updated successfully', '', jasmine.anything());
    expect(router.navigate).toHaveBeenCalledWith([], { queryParams: { saved: null }, queryParamsHandling: 'merge', replaceUrl: true });

    openPage(7, { savedMessageInUrl: true }, '?saved=created');

    expect(form._snackBar.open).toHaveBeenCalledWith('Your Voucher is created successfully', '', jasmine.anything());
  });

  it('does not show it in a dialog or an embedded search form', () => {
    openPage(null, { savedMessageInUrl: true, isDialog: true }, '?saved=updated');
    const dialogSnackBar = form._snackBar;
    openPage(null, { savedMessageInUrl: true }, '?saved=updated');

    expect(dialogSnackBar.open).not.toHaveBeenCalled();
    expect(form._snackBar.open).not.toHaveBeenCalled();
  });

  it('ignores any other saved value', () => {
    openPage('add', { savedMessageInUrl: true }, '?saved=deleted');

    expect(form._snackBar.open).not.toHaveBeenCalled();
  });

  it('ignores ?saved= without savedMessageInUrl', () => {
    openPage('add', {}, '?saved=updated');

    expect(form._snackBar.open).not.toHaveBeenCalled();
    expect(router.navigate).not.toHaveBeenCalled();
  });
});
