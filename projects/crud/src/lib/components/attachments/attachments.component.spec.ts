import { EventEmitter } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { UntypedFormControl, UntypedFormGroup } from '@angular/forms';

import { AttachmentsComponent } from './attachments.component';

describe('AttachmentsComponent', () => {
  let component: AttachmentsComponent;
  let fixture: ComponentFixture<AttachmentsComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      declarations: [ AttachmentsComponent ]
    })
    .compileComponents();
  });

  beforeEach(() => {
    fixture = TestBed.createComponent(AttachmentsComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});

describe('AttachmentsComponent read-only', () => {
  it('does not delete a file while the field is disabled', () => {
    const attachments: any = Object.create(AttachmentsComponent.prototype);
    attachments.config = { name: 'files' };
    attachments.formGroup = new UntypedFormGroup({ files: new UntypedFormControl({ value: null, disabled: true }) });
    attachments.deleteAttachment = new EventEmitter();
    spyOn(attachments.deleteAttachment, 'next');

    attachments.deleteFile({ id: 3, file: 'https://example.test/a.pdf' }, 0);

    expect(attachments.deleteAttachment.next).not.toHaveBeenCalled();
  });
});
