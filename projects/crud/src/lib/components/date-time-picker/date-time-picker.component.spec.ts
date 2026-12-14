import { ComponentFixture, TestBed, waitForAsync } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';

import { DateTimePickerComponent } from './date-time-picker.component';

describe('DateTimePickerComponent', () => {
  let component: DateTimePickerComponent;
  let fixture: ComponentFixture<DateTimePickerComponent>;

  beforeEach(waitForAsync(() => {
    TestBed.configureTestingModule({
      declarations: [ DateTimePickerComponent ]
    })
    .compileComponents();
  }));

  beforeEach(() => {
    fixture = TestBed.createComponent(DateTimePickerComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('DateTimePickerComponent disabled state', () => {
  let picker: DateTimePickerComponent;
  let outer: UntypedFormControl;

  beforeEach(() => {
    outer = new UntypedFormControl(null);
    picker = new DateTimePickerComponent();
    picker.formGroup = new UntypedFormGroup({ at: outer });
    picker.config = { name: 'at', label: 'At' };
    picker.ngOnChanges();
  });

  it('marks the form changed once a date is picked', () => {
    picker.ngOnInit();

    picker.selectedMoment.setValue(new Date(2026, 9, 22));

    expect(outer.value).toBe('2026-10-22');
    expect(outer.dirty).toBeTrue();
  });

  it('disables its input while the form control is disabled', () => {
    outer.disable();

    expect(picker.selectedMoment.disabled).toBeTrue();

    outer.enable();

    expect(picker.selectedMoment.enabled).toBeTrue();
  });
});
