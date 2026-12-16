import { ChangeDetectorRef, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatMenuModule } from '@angular/material/menu';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, Router } from '@angular/router';
import { MissingTranslationHandler, MissingTranslationHandlerParams, TranslateModule } from '@ngx-translate/core';
import { of } from 'rxjs';

import { ApiService } from '../../services/api.service';
import { GetSelectorPipe } from '../pipes/get-selector.pipe';
import { ListingComponent } from './listing.component';

describe('ListingComponent', () => {
  let fixture: ComponentFixture<ListingComponent>;
  let component: ListingComponent;
  let api: { fetch: jasmine.Spy };
  let router: { navigate: jasmine.Spy };

  let snackBar: jasmine.SpyObj<MatSnackBar>;

  function createListing(metadata: object, queryParams: object = {}, viewExtras: object = {}): void {
    snackBar = jasmine.createSpyObj('MatSnackBar', ['open']);
    api = { fetch: jasmine.createSpy('fetch').and.returnValue(of([{ id: 1 }, { id: 2 }])) };
    router = { navigate: jasmine.createSpy('navigate') };
    TestBed.configureTestingModule({
      declarations: [ListingComponent, GetSelectorPipe],
      imports: [TranslateModule.forRoot({ missingTranslationHandler: { provide: MissingTranslationHandler, useValue: { handle: interpolate } } }), MatMenuModule, MatButtonModule, NoopAnimationsModule],
      providers: [
        { provide: ApiService, useValue: api },
        { provide: MatDialog, useValue: {} },
        { provide: MatDialogRef, useValue: {} },
        { provide: Router, useValue: router },
        { provide: MatSnackBar, useValue: snackBar },
        { provide: ActivatedRoute, useValue: { queryParams: of(queryParams) } },
      ],
      schemas: [NO_ERRORS_SCHEMA],
    });
    fixture = TestBed.createComponent(ListingComponent);
    component = fixture.componentInstance;
    component.viewConfig = {
      search: { enabled: false },
      pagination: { enabled: false },
      ...viewExtras,
      metadata: { api: 'x', fields: [], listingFields: [], formActions: [], ...metadata },
    } as any;
    fixture.detectChanges();
  }

  function findCell(metadata: object, row: object): unknown {
    createListing(metadata);
    return (component.columns.find(column => column.header === 'Status') as any).cell(row);
  }

  it('marks false for a cross with showCrossWhenFalse', () => {
    const status = { name: 'is_active', label: 'Status', type: 'select', showCrossWhenFalse: true };

    expect(findCell({ fields: [status], listingFields: ['is_active'] }, { is_active: false })).toBe('boolean-false');
  });

  it('puts the row selection column first', () => {
    const status = { name: 'is_active', label: 'Status', type: 'select' };

    createListing({ fields: [status], listingFields: ['is_active'], formActions: [{ name: 'select', isShown: false }] });

    expect(component.columns.map(column => column.columnDef)[0]).toBe('checked');
  });

  it('shows the choice description for true and false with showChoiceDescription', () => {
    const choices = [{ id: 'true', description: 'Active' }, { id: 'false', description: 'Inactive' }];
    const status = { name: 'is_active', label: 'Status', type: 'select', showChoiceDescription: true, control: { choices } };

    createListing({ fields: [status], listingFields: ['is_active'] });
    const cell = (component.columns.find(column => column.header === 'Status') as any).cell;

    expect([cell({ is_active: true }), cell({ is_active: false })]).toEqual(['Active', 'Inactive']);
  });

  it('leaves false empty without the flag', () => {
    const status = { name: 'is_active', label: 'Status', type: 'select' };

    expect(findCell({ fields: [status], listingFields: ['is_active'] }, { is_active: false })).toBeFalse();
  });

  function findBulkButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('.bulk_btn');
  }

  function findPostItem(): HTMLButtonElement {
    findBulkButton().click();
    fixture.detectChanges();
    return document.querySelector('.mat-mdc-menu-panel [data-cy="bulk-post"]');
  }

  it('always shows Bulk Actions, with its actions disabled until a row is ticked', () => {
    createListing({ bulkActionsAlwaysShown: true, bulkActions: [{ name: 'Post', minLength: 1 }] });

    expect(findBulkButton().disabled).toBeFalse();
    expect(findPostItem().disabled).toBeTrue();
  });

  it('enables an action once enough rows are ticked', () => {
    createListing({ bulkActionsAlwaysShown: true, bulkActions: [{ name: 'Post', minLength: 1 }] });
    component.selection.select(component.dataSource.data[0]);
    fixture.componentRef.injector.get(ChangeDetectorRef).markForCheck();
    fixture.detectChanges();

    expect(findPostItem().disabled).toBeFalse();
  });

  it('hides Bulk Actions until a row is ticked without the flag', () => {
    createListing({ bulkActions: [{ name: 'Post', minLength: 1 }] });

    expect(findBulkButton()).toBeNull();
  });

  it('keeps a refetched row ticked by id, and lets the user untick it', () => {
    createListing({ bulkActionsAlwaysShown: true });
    component.selection.select(component.dataSource.data[0]);
    api.fetch.and.returnValue(of([{ id: 1 }, { id: 2 }]));

    component.fetch();
    const refetchedRow = component.dataSource.data[0];

    expect(component.selection.isSelected(refetchedRow)).toBeTrue();

    component.selection.toggle(refetchedRow);

    expect(component.selection.isEmpty()).toBeTrue();
  });

  it('shows the saved snackbar when opened with ?saved=updated, then drops the param', () => {
    createListing({ label: 'Voucher', savedMessageInUrl: true }, { saved: 'updated' });

    expect(snackBar.open).toHaveBeenCalledWith('Your Voucher is updated successfully', '', jasmine.anything());
    expect(router.navigate).toHaveBeenCalledWith([], { queryParams: { saved: null }, queryParamsHandling: 'merge', replaceUrl: true });
  });

  it('does not show it in a dialog or pick listing', () => {
    createListing({ label: 'Voucher', savedMessageInUrl: true }, { saved: 'updated' }, { dialog_mode: true });

    expect(snackBar.open).not.toHaveBeenCalled();
  });

  it('does not send saved to the API as a filter', () => {
    createListing({ label: 'Voucher', default_filters: [], savedMessageInUrl: true }, { saved: 'updated' });

    expect(api.fetch.calls.mostRecent().args[1].keys()).not.toContain('filter{saved}');
  });

  it('ignores any other saved value', () => {
    createListing({ label: 'Voucher', savedMessageInUrl: true }, { saved: 'deleted' });

    expect(snackBar.open).not.toHaveBeenCalled();
  });

  it('treats saved as any other filter without savedMessageInUrl', () => {
    createListing({ label: 'Voucher', default_filters: [] }, { saved: 'updated' });

    expect(snackBar.open).not.toHaveBeenCalled();
    expect(api.fetch.calls.mostRecent().args[1].keys()).toContain('filter{saved}');
  });

  it('hides Add New when canAdd is false', () => {
    createListing({ canAdd: false });

    expect(fixture.nativeElement.querySelector('#create-btn')).toBeNull();
  });
});

function interpolate(params: MissingTranslationHandlerParams): string {
  return params.translateService.parser.interpolate(params.key, params.interpolateParams);
}
