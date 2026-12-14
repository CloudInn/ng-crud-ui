import { AbstractControl } from '@angular/forms';
import { Subscription } from 'rxjs';

export function followDisabledState(source: AbstractControl, target: AbstractControl): Subscription {
    const follow = () => {
        if (source.disabled !== target.disabled) {
            source.disabled ? target.disable({ emitEvent: false }) : target.enable({ emitEvent: false });
        }
    };
    follow();
    return source.statusChanges.subscribe(follow);
}
