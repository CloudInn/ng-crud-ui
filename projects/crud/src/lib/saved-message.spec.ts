import { TestBed } from '@angular/core/testing';
import { TranslateModule, TranslateService } from '@ngx-translate/core';
import { getSavedMessage } from './saved-message';

describe('getSavedMessage', () => {
  it('shows the label in English when the app has no translation for the message', () => {
    TestBed.configureTestingModule({ imports: [TranslateModule.forRoot()] });

    expect(getSavedMessage(TestBed.inject(TranslateService), 'Voucher', 'created')).toBe('Your Voucher is created successfully');
  });
});
