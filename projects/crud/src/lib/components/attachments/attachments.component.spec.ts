import { EventEmitter, NO_ERRORS_SCHEMA } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule, UntypedFormControl, UntypedFormGroup } from '@angular/forms';
import { TranslateModule } from '@ngx-translate/core';

import { AttachmentsService } from '../../services/attachments.service';
import { FileUploadComponent } from '../file-upload/file-upload.component';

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

describe('AttachmentsComponent upload', () => {
  it('lists an uploaded file and clears the file input', async () => {
    await TestBed.configureTestingModule({
      declarations: [AttachmentsComponent, FileUploadComponent],
      imports: [ReactiveFormsModule, TranslateModule.forRoot()],
      providers: [{ provide: AttachmentsService, useValue: {} }],
      schemas: [NO_ERRORS_SCHEMA],
    }).compileComponents();
    const fixture = TestBed.createComponent(AttachmentsComponent);
    const files = new UntypedFormControl(null);
    fixture.componentInstance.formGroup = new UntypedFormGroup({ files });
    fixture.componentInstance.config = { name: 'files' };
    fixture.componentInstance.ngOnChanges();
    fixture.detectChanges();

    files.setValue([new File(['x'], 'invoice.pdf')]);

    expect(fixture.componentInstance.attachments.map(file => file.name)).toEqual(['invoice']);
    expect((fixture.nativeElement.querySelector('#file') as HTMLInputElement).value).toBe('');
  });
});
