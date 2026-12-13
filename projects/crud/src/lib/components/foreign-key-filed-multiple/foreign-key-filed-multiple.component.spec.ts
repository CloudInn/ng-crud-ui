import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { UntypedFormControl } from '@angular/forms';
import { of } from 'rxjs';

import { ForeignKeyFiledMultipleComponent } from './foreign-key-filed-multiple.component';

describe('ForeignKeyFiledMultipleComponent', () => {
  let component: ForeignKeyFiledMultipleComponent;
  let fixture: ComponentFixture<ForeignKeyFiledMultipleComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [ ForeignKeyFiledMultipleComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(ForeignKeyFiledMultipleComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('ForeignKeyFiledMultipleComponent changes', () => {
  it('marks the form changed when the user picks options', () => {
    const multiple: any = Object.create(ForeignKeyFiledMultipleComponent.prototype);
    multiple.config = { name: 'tags', resolveValueFrom: 'id' };
    multiple._underlyingCtrl = new UntypedFormControl([]);
    multiple.currentControl = new UntypedFormControl([]);

    multiple.selected([7]);

    expect(multiple.currentControl.dirty).toBeTrue();
  });
});

describe('ForeignKeyFiledMultipleComponent search', () => {
  function fetchWith(metadata: object): any {
    const api = { fetch: jasmine.createSpy('fetch').and.returnValue(of([])) };
    const multiple = new ForeignKeyFiledMultipleComponent(api as any, null);
    multiple.controlConfig = { metadata: { api: 'x', filter: true, ...metadata } } as any;
    multiple.fetch('Cov');
    return api.fetch.calls.mostRecent().args[1];
  }

  it('searches one field with filter{field.icontains}', () => {
    expect(fetchWith({ searchParam: 'number' }).get('filter{number.icontains}')).toBe('cov');
  });

  it('searches number or description with filter{|field.icontains}', () => {
    const params = fetchWith({ searchParam: 'number|description' });
    expect(params.keys()).toEqual(['filter{|number.icontains}', 'filter{|description.icontains}']);
    expect(params.get('filter{|description.icontains}')).toBe('cov');
  });
});
