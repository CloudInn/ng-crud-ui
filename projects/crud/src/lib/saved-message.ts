import { TranslateService } from '@ngx-translate/core';

const SAVED_MESSAGES = {
    created: 'Your {{label}} is created successfully',
    updated: 'Your {{label}} is updated successfully',
};

export function getSavedMessage(translate: TranslateService, label: string, saved: 'created' | 'updated'): string {
    const translatedLabel = translate.instant(label);
    return translate.instant(SAVED_MESSAGES[saved], { label: translatedLabel }).replace('{{label}}', translatedLabel);
}
