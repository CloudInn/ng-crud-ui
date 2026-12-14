import { ActionDialogComponent } from '../action-dialog/action-dialog.component';
import { Component, OnInit, Input, Output, EventEmitter, ViewChild, ElementRef, OnDestroy } from '@angular/core';
import { AbstractControl, UntypedFormArray, UntypedFormGroup, ValidationErrors } from '@angular/forms';

import { ApiService } from '../../services/api.service';
import { FormService } from '../../services/form.service';
import { FieldConfig, FieldSetControlConfig, FormSetControlConfig } from '../../models/metadata';
// type-only: models/views imports this component back, and from Angular 14 the partial compiler
// rejects that cycle (NG3003). A type import is erased, so nothing changes at runtime.
import type { FormActions, FormViewer } from '../../models/views';
import { HttpParams } from '@angular/common/http';
import { Router } from '@angular/router';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { IframeModalComponent } from '../../components/iframe-modal/iframe-modal.component';
import { SearchDialogComponent } from '../../containers/search-dialog/search-dialog.component';
import { AttachmentsService } from '../../services/attachments.service';
import { Subscription } from 'rxjs';
import * as moment_ from 'moment';
const moment = (moment_ as any).default ?? moment_;
import { DateAdapter, MAT_DATE_FORMATS } from '@angular/material/core';
import { CustomDateAdapter, MY_FORMATS } from '../../custom-date-adapter';
import { HistoryComponent } from '../history/history.component';
import { TranslateService } from '@ngx-translate/core';
import { ErrorHanlderService } from '../../services/error-hanlder.service';
import { getSavedMessage } from '../../saved-message';

@Component({
    standalone: false,
    selector: 'ng-crud-model-form',
    templateUrl: './model-form.component.html',
    styleUrls: ['./model-form.component.scss'],
    exportAs: 'ngcrudui-model-form',
    providers: [
        { provide: DateAdapter, useClass: CustomDateAdapter },
        { provide: MAT_DATE_FORMATS, useValue: MY_FORMATS }
    ]
})
export class ModelFormComponent implements OnInit, OnDestroy {

    @Input() viewConfig: FormViewer;
    @Input() expanded: boolean;
    @Input() mode = 'search';
    @Input() id = null;
    @Output() submit = new EventEmitter<any>();
    @ViewChild('iframe', { static: false }) iframe: ElementRef;
    formGroup: UntypedFormGroup = new UntypedFormGroup({});
    formsets: FieldConfig[] = [];
    subFormsets: FieldConfig[] = [];
    is_ready = false;
    controlsConfig: FieldConfig[] = [];
    actions: {};
    submitButtonText = 'Search';
    _visibleControls: FieldConfig[] = [];
    disabled = false;
    initialLoading = false;
    saving = false;
    fileUrl;
    fileName;
    openedInaialog: boolean;
    dropDownActionButtons: any = [];
    normalActionButtons: any = [];
    response: any;
    record: any;
    readOnly = false;
    isExpanded: boolean = false;
    viewMode;
    iframeSrc = '';
    subscriptions = new Subscription();
    searchErrors: string[] = [];
    formErrors: string[] = [];
    searchFieldErrors: Array<{ key: string, value: string }> = [];
    hasSearchError = false;
    constructor(
        private api: ApiService,
        private formService: FormService,
        private _snackBar: MatSnackBar,
        private dialog: MatDialog,
        private router: Router,
        private creationDialogRef: MatDialogRef<SearchDialogComponent>,
        private iframeModal: MatDialogRef<IframeModalComponent>,
        private attacmentsService: AttachmentsService,
        private translate: TranslateService,
        private errorService: ErrorHanlderService
    ) {
        // Only in search mode. A rejected search has no other surface - it never reaches
        // displayError/openSnackBar, because submitting a filter form emits and the parent runs the
        // request. Create and edit do call those, and showing both is the duplicate that got
        // ErrorHandlingComponent removed.
        this.subscriptions.add(this.errorService.getError().subscribe(err => {
            this.hasSearchError = this.mode === 'search' && err?.hasErr === true && err?.error !== undefined;
            this.searchErrors = [];
            this.searchFieldErrors = [];
            if (!this.hasSearchError) {
                return;
            }
            if (err.type === 'forbidden') {
                this.searchErrors.push(err.error);
            } else if (err.type === 'bad request') {
                this.collectSearchErrors(err.error);
            }
        }));
    }

    /** DRF body: {field: messages}; `detail` and `error` are request-wide rather than per field. */
    private collectSearchErrors(error: any): void {
        if (error === null || error === undefined) {
            return;
        }
        if (typeof error === 'string') {
            this.searchErrors.push(error);
            return;
        }
        Object.keys(error).forEach(key => {
            const messages = Array.isArray(error[key]) ? error[key] : [error[key]];
            messages.forEach(message => {
                if (typeof message !== 'string') {
                    this.collectSearchErrors(message);
                } else if (key === 'error' || key === 'detail') {
                    this.searchErrors.push(message);
                } else {
                    this.searchFieldErrors.push({ key, value: message });
                }
            });
        });
    }
    ngOnInit() {
        this.viewMode = this.viewConfig.viewMode;
        this.openedInaialog = this.viewConfig?.metadata?.isDialog;
        this.controlsConfig = this.viewConfig.controls;
        this._visibleControls = this.controlsConfig.filter(c => c.isHidden !== true);
        this.dropDownActionButtons = this.viewConfig?.metadata?.formActions.filter(action => action.dropdown);
        this.normalActionButtons = this.viewConfig?.metadata?.formActions.filter(action => !action.dropdown);
        this.formGroup = this.formService.create(this.controlsConfig, this.mode);
        // Separate the formset fields to their object, so that they can be rendered
        // beneath the main controls.
        this.formsets = this.viewConfig.controls.filter(field => field.type === 'formset');
        this.subFormsets = this.viewConfig.controls.filter(field => field.control?.subFields);
        this.is_ready = true;
        if (this.viewMode === 'iframe') {
            this.appendIframeSrc(this.id);
        } else if (this.id === 'add' || (!this.id && this.openedInaialog)) {
            this.mode = 'create';
            this.submitButtonText = this.translate.instant('Create');
            this.formGroup = this.formService.create(this.controlsConfig);
            this.readOnly = this.viewConfig.metadata.canAdd === false;
            if (this.readOnly) {
                this.formGroup.disable();
            }
        } else if (this.id !== null) {
            this.mode = 'edit';
            this.initialLoading = true;
            this.submitButtonText = this.translate.instant('Update');
            this.actions = this.viewConfig.actions;
            this.editForm(this.id, 'openPage');
        }
        if (this.isSavedMessageCarried() && (this.mode === 'create' || this.mode === 'edit')) {
            this.showSavedMessageFromUrl();
        }
        this.updateFormBasedOnWindowMessages();
    }

    private showSavedMessageFromUrl(): void {
        const saved = this.router.parseUrl(this.router.url).queryParamMap.get('saved');
        if (saved === 'created' || saved === 'updated') {
            this.openSnackBar(getSavedMessage(this.translate, this.viewConfig.metadata.label, saved), 'success');
            this.router.navigate([], { queryParams: { saved: null }, queryParamsHandling: 'merge', replaceUrl: true });
        }
    }

    appendIframeSrc(id?) {
         this.iframeSrc = `${this.viewConfig.external_link.link}` + `${this.id}/?` + `${this.viewConfig.external_link.params.join('&')}`;
    }

    toggleExpansion() {
        this.isExpanded = !this.isExpanded
    }

    updateFormBasedOnWindowMessages() {
        window.addEventListener('message', message => {
            if (typeof message.data === 'string' && message.data?.includes('attachmentsUpdated')) {
                if (this.id) {
                    this.iframeModal.close();
                    this.editForm(this.id);
                }
            } else if (typeof message.data === 'string' && message.data?.includes('refreshForm')) {
                this.dialog.closeAll();
                this._submitSearchFormWithFilters();
            }
        });
    }

    editForm(id, state?, onLoaded?: () => void) {
        const params = this.populateParams();
        this.api.fetch(this.viewConfig.metadata.api + id, params).subscribe(data => {
            let data_modified = { ...data };
            this.initialLoading = false;
            onLoaded?.();
            if (this.viewConfig.metadata.search_key) {
                data_modified = data[this.viewConfig.metadata.search_key];
            }
            this.formGroup = this.formService.update(this.controlsConfig, data_modified);
            this.record = data_modified;
            this.readOnly = !!this.viewConfig.metadata.isReadOnly?.(this.record);
            if (this.readOnly) {
                this.formGroup.disable();
            }
            if (!state) {
                this.showSuccessMessage();
            }
        }, err => {
            this.initialLoading = false;
            onLoaded?.();
            this.displayError(err.error);
        });
    }
    populateParams() {
        let searchParams = new HttpParams();
        if (this.viewConfig.metadata.includeParams) {
            this.viewConfig.metadata.queryParams.forEach((field) => {
                searchParams = searchParams.append('include[]', field);
            });
        }
        return searchParams;
    }

    getFormErrors() {
        Object.keys(this.formGroup.controls).forEach(key => {
            if (this.formGroup.get(key) !== null) {
                const controlErrors: ValidationErrors = this.formGroup.get(key).errors;
                if (controlErrors != null) {
                    Object.keys(controlErrors).forEach(keyError => {
                        this.formGroup.get(key).markAsTouched();
                    });
                }
            }
        });
        const formSet = this.viewConfig.controls.find(el => el.type === 'formset');

        if (formSet) {
            const formArray = this.formGroup.get(formSet.name) as UntypedFormArray;
            formArray.controls.forEach((fg: UntypedFormGroup) => {
                Object.keys(fg.controls).forEach(k => {
                    const controlErrors = fg.get(k).errors;
                    if (controlErrors !== null) {
                        fg.get(k).markAsTouched();
                    }
                });
            });
            this.formGroup.updateValueAndValidity();
        }
    }

    isShown(link: FormActions): boolean {
        if (typeof link.isShown !== 'function') {
            return !!link.isShown;
        }
        return !!this.record && link.isShown(this.record);
    }

    isBlockedByEdits(link: FormActions): boolean {
        return link.action === 'run' && this.formGroup.dirty;
    }

    onAction(link: any): void {
        switch (link.action) {
            case 'run':
                this.runAction(link);
                break;

            case 'iframe':
                this.openIframe(link);
                break;
    
            case 'request':
                this.handleRequest(link);
                break;
    
            case 'dialog':
                this.openActionDialog(link);
                break;
    
            default:
                this.requestAction(link);
                break;
        }
    }

    private runAction(link: any): void {
        if (this.saving) {
            return;
        }
        this.saving = true;
        this.formErrors = [];
        let ran = false;
        link.run(this.record).subscribe({
            next: res => {
                ran = true;
                this.editForm(this.id, 'run', () => this.saving = false);
                if (res?.message) {
                    this.openSnackBar(res.message, 'success');
                }
            },
            error: err => {
                this.saving = false;
                this.displayError(err.error);
            },
            complete: () => {
                if (!ran) {
                    this.saving = false;
                }
            },
        });
    }

    private handleRequest(link: any): void {
        const type = link.type?.toLowerCase();
    
        if (type === 'scan') {
            this.fillFormControls(link);
        } else if (type === 'history') {
            this.initialLoading = true;
            const url = link.api?.replace('{id}', this.id);
    
            this.api.fetch(url).subscribe(
                logs => {
                    this.initialLoading = false;
                    this.dialog.open(HistoryComponent, {
                        height: '95vh',
                        width: '100vw',
                        data: { logs }
                    });
                },
                () => {
                    this.initialLoading = false;
                }
            );
        } else {
            this.requestAction(link);
        }
    }
    
    openIframe(link) {
        this.iframeModal = this.dialog.open(IframeModalComponent, {
            height: '95vh',
            width: '100vw',
            data: {
                'src': `${link.api}${this.id}${link.params}`,
                'title': link.name,
                'color': 'grey',
                'iframeId': link.iframeID
            }
        });
    }

    openActionDialog(options) {
        const dialogRef = this.dialog.open(ActionDialogComponent, {
            height: '168px',
            width: '510px',
            data: options.dialogData,
        });
        dialogRef.afterClosed().subscribe((result) => {
            if (result) {
                const link = {};
                link['fetchDataFunction'] = options.dialogData.actionButtons.find(opt => opt.name === result)?.fetchDataFunction;
                this.initialLoading = true;
                this.fillFormControls(link);
            }
        });
    }

    fillFormControls(link) {
        const linkDataObservable = link.fetchDataFunction(this.formGroup.value);
        this.subscriptions.add(
            linkDataObservable.subscribe(data => {
                if (data?.scannedData && !data?.error) {
                    this.initialLoading = false;
                    if (data?.scannedData?.attachments) {
                        this.attacmentsService.attachmentsFormData.push(...Array.from(data?.scannedData?.attachments));
                    }
                    this.formGroup = this.formService.update(this.controlsConfig, { ...this.formGroup.value, ...data?.scannedData });
                    this._onSubmit('saveAndEdit');
                } else if (data?.error) {
                    this.initialLoading = false;
                }
            }, err => {
                this.initialLoading = false;
            })
        );

    }

    requestAction(link) {
        this.fileName = `Profile${this.id}.${link.fileType}`;
        this.api[link.type](link.api + this.id + '/' + link.params, link.body).subscribe(res => {
            if (link.type === 'download') {
                var downloadURL = window.URL.createObjectURL(res);
                var a = document.createElement('a');
                a.href = downloadURL;
                a.download = `${this.id}.${link.fileType}`;
                a.click();
            } else {
                this._snackBar.open(res['message'], '', {
                    duration: 2000,
                    panelClass: 'success'
                });
                const url = this.router.url;
                this.router.navigate([url.substr(0, url.indexOf(this.id))]);
            }
        }, err => {
            this._snackBar.open(err.error.error, '', {
                duration: 2000,
                panelClass: 'others-bar'
            });
        });
    }
    saveAndEdit() {
        this.is_ready = false;
        const url = this.router.url;
        if (this.mode === 'edit') {
            this.is_ready = true;
            this.editForm(this.id);
        } else {
            this.initialLoading = false;
            this.router.navigate([`${url.substr(0, url.indexOf('add'))}/${this.id}`], this.getSavedNavigationExtras());
            this.showSuccessMessageUnlessCarried();
        }
    }
    saveAndAdd() {
        this.is_ready = false;
        if (this.mode === 'create') {
            this.is_ready = true;
        }
        this.formGroup = this.formService.create(this.controlsConfig);
        const path = this.router.url.split('?')[0];
        const staysOnAddPage = this.mode === 'create';
        this.router.navigate([`${path.substring(0, path.lastIndexOf('/'))}/add`], staysOnAddPage ? undefined : this.getSavedNavigationExtras());
        this.initialLoading = false;
        if (staysOnAddPage) {
            this.showSuccessMessage();
        } else {
            this.showSuccessMessageUnlessCarried();
        }
    }
    save() {
        this.is_ready = false;
        if (!this.openedInaialog) {
            const url = this.router.url;
            if (this.mode === 'create') {
                this.router.navigate([url.substr(0, url.indexOf('add'))], this.getSavedNavigationExtras());
            } else {
                this.router.navigate([url.substr(0, url.indexOf(this.id))], this.getSavedNavigationExtras());
            }
        }
        this.showSuccessMessageUnlessCarried();
    }

    getSavedNavigationExtras(): { queryParams: { saved: string } } | undefined {
        if (this.isSavedMessageCarried()) {
            return { queryParams: { saved: this.mode === 'create' ? 'created' : 'updated' } };
        }
        return undefined;
    }

    showSuccessMessageUnlessCarried(): void {
        if (!this.isSavedMessageCarried()) {
            this.showSuccessMessage();
        }
    }

    isSavedMessageCarried(): boolean {
        return !!this.viewConfig.metadata.savedMessageInUrl && !this.openedInaialog;
    }

    showSuccessMessage(): void {
        const saved = this.mode === 'create' ? 'created' : 'updated';
        const label = this.viewConfig.metadata.label;
        const message = this.viewConfig.metadata.savedMessageInUrl
            ? getSavedMessage(this.translate, label, saved)
            : `Your ${label} is ${saved} successfully`;
        this.openSnackBar(message, 'success');
    }

    isEmptyObject(obj) {
        return Object.keys(obj).every(x => {
            return obj[x] === '' || obj[x] == null;
        });
    }
    removeEmptyFormsets() {
        this.subFormsets.forEach(formset => {
            const formsetName = formset.name;
            this.formGroup.value[formsetName] = this.formGroup.value[formsetName].filter(item => {
                return this.isEmptyObject(item) ? null : item;
            });
        });

        this.formsets.forEach(formset => {
            const formsetName = formset.name;
            this.formGroup.value[formsetName] = this.formGroup.value[formsetName].filter(item => {
                return this.isEmptyObject(item) ? null : item;
            });
        });
    }

    _onSubmit(action_type?) {
        if (this.saving) {
            return;
        }
        this.saving = true;
        this.clearServerErrors(this.formGroup);
        this.formErrors = [];
        this.viewConfig.metadata.default_filters = [];
        if (this.isValidIgnoringBlankRows()) {
            this.disabled = true;
            this.changeFieldsBeforeSending();
            this.removeEmptyFormsets();
            if (this.mode === 'create') {
                this.api.post(this.viewConfig.metadata.api, this.formGroup.value).subscribe(res => {
                    this.saving = false;
                    this.initialLoading = true;
                    this.disabled = false;
                    this.id = res[this.viewConfig.metadata.search_key].id;
                    this.response = res[this.viewConfig.metadata.search_key];
                    this.record = this.response;
                    this.handlePostSubmit(action_type, res);

                }, (error) => {
                    this.saving = false;
                    this.disabled = false;
                    this.displayError(error.error);
                });
            } else if (this.mode === 'edit' && this.id) {
                this.api.put(`${this.viewConfig.metadata.api}${this.id}/`, this.formGroup.value).subscribe(res => {
                    this.saving = false;
                    this.initialLoading = true;
                    this.disabled = false;
                    this.response = res[this.viewConfig.metadata.search_key];
                    this.record = this.response;
                    this.handlePostSubmit(action_type, res);
                }, (error) => {
                    this.saving = false;
                    this.disabled = false;
                    this.displayError(error.error);
                });
            } else {
               this._submitSearchFormWithFilters();
            }
        } else {
            this.saving = false;
            this.getFormErrors();
        }
    }

    private isValidIgnoringBlankRows(): boolean {
        if (this.formGroup.disabled || this.formGroup.errors) {
            return false;
        }
        return Object.values(this.formGroup.controls).every(control => control.disabled || (control instanceof UntypedFormArray
            ? control.controls.every(row => row.valid || this.isEmptyObject(row.value))
            : control.valid));
    }

    private _submitSearchFormWithFilters(): void {
        this.saving = false;
        this.initialLoading = false;
                const contains_ctrl = this.viewConfig.controls.filter(ctrl => ctrl.iContains);
                this.viewConfig.controls.forEach(ctrl => {
                    if (ctrl.showInListing === false && this.formGroup.value.hasOwnProperty(ctrl.name)) {
                        delete this.formGroup.value[ctrl.name];
                    }
                });
                this.submit.emit({ ...this.formGroup.value, iContains: contains_ctrl });
    }

    changeFieldsBeforeSending() {
        this.controlsConfig.forEach(ctrl => {
            if (ctrl.type === 'fieldset') {
                ctrl.control['fields'].forEach(f => {
                    this.checkForirgnKey(f);
                    this.modifyDateFields(f);
                });
            } else if (ctrl.type === 'formset' && this.viewConfig.metadata.convertFormsetRows) {
                (this.formGroup.get(ctrl.name) as UntypedFormArray).controls.forEach((row: UntypedFormGroup) => {
                    ctrl.control['fields'].forEach(f => {
                        this.checkForirgnKey(f, row);
                        this.modifyDateFields(f, row);
                    });
                });
            } else {
                this.checkForirgnKey(ctrl);
                this.modifyDateFields(ctrl);
            }
        });
    }

    modifyDateFields(ctrl, group: UntypedFormGroup = this.formGroup) {
        if (ctrl.type === 'date') {
            if (group.get([ctrl.name]).value !== null) {
                let date = group.get([ctrl.name]).value;
                if (typeof date !== 'string') {
                    date = moment(date).format('YYYY-MM-DD');
                }
                group.get([ctrl.name]).patchValue(date, { emitEvent: false });
                group.updateValueAndValidity();
            }
        }
    }

    handlePostSubmit(action_type, res) {
        const fieldWithPostSubmit = this.checkForPostSubmit();
        if (fieldWithPostSubmit.length > 0) {
            fieldWithPostSubmit.forEach(f => {
                if (this.formGroup.get(f.name).value) {
                    this.applyPostSubmit(
                        f,
                        res[this.viewConfig.metadata.search_key].id,
                        { action_type: action_type });
                } else {
                    this.performAction(action_type);
                }
            });
        } else {
            this.performAction(action_type);
        }
        if (this.openedInaialog) {
            this.creationDialogRef.close(this.response);
        }
    }

    checkForirgnKey(ctrl, group: UntypedFormGroup = this.formGroup) {
        if (ctrl.type === 'foreignKey') {
            this.updateForiegnKeyField(ctrl, group);
        }
        if (ctrl.type === 'foreignKey_multiple') {
            this.updateForiegnKeyMultipleField(ctrl, group);
        }
    }
    elementDeleted(event) {
        this.applyPostSubmit(event.config, this.id, { elemId: event.fileId });
    }
    applyPostSubmit(field: FieldConfig, id: string, options?) {
        field.postSubmitHookActions.forEach(action => {
            if (action.type === 'POST' && !options.elemId) {
                this.api.post(`${this.viewConfig.metadata.api}${id}${action.apiUrl}`,
                    this.formGroup.get(field.name).value, field.name).subscribe(res => {
                        this.editForm(id);
                        if (options.action_type) {
                            this.performAction(options.action_type);
                        }
                    }, err => {
                        this.initialLoading = false;
                        this.displayError(err.error);
                        this.editForm(id);
                    });
            } else if (action.type === 'DELETE' && options.elemId) {
                this.initialLoading = true;
                this.api.delete(`${this.viewConfig.metadata.api}${id}${action.apiUrl}`, options.elemId).subscribe(res => {
                    this.editForm(id);
                }, err => {
                    this.displayError(err.error);
                    this.initialLoading = false;
                });
            }
        });
    }

    displayError(error) {
        this.formErrors = [];
        const inForm = this.viewConfig.metadata.showServerErrorsInForm;
        if (inForm && (error === null || typeof error !== 'object')) {
            this.openSnackBar(this.translate.instant('Something went wrong. Please try again.'), 'error');
            return;
        }
        if (inForm && this.placeErrors(this.formGroup, error, this.listFieldConfigs(this.controlsConfig))) {
            this.formErrors.push(...['detail', 'error'].filter(key => error[key]).map(key => `${error[key]}`));
            return;
        }
        if (error?.non_field_errors) {
            this.openSnackBar(`${error.non_field_errors[0]}`, 'error');
        } else if (Object.keys(error)?.length) {
            let message = '';
            Object.keys(error).forEach((key: string) => {
                message += inForm && key === 'detail' ? error[key] : key + ' : ' + error[key];
            });
            this.openSnackBar(message, 'error');
        } else {
            this.openSnackBar(this.translate.instant('Please review your data and try again!'), 'error');
        }
    }

    private listFieldConfigs(configs: FieldConfig[]): FieldConfig[] {
        return (configs ?? []).reduce((fields, config) => {
            return fields.concat(config.type === 'fieldset' ? (config.control as FieldSetControlConfig).fields : [config]);
        }, [] as FieldConfig[]);
    }

    private placeErrors(control: AbstractControl, body: any, configs: FieldConfig[]): boolean {
        if (!body || typeof body !== 'object') {
            return false;
        }
        const sentRows = control instanceof UntypedFormArray ? this.listSentRows(control) : null;
        let placed = false;
        Object.keys(body).forEach(key => {
            if (key !== 'detail' && key !== 'error') {
                const rowKey = sentRows ? String(sentRows[+key] ?? key) : key;
                placed = this.placeError(control, rowKey, body[key], configs) || placed;
            }
        });
        return placed;
    }

    private listSentRows(rows: UntypedFormArray): number[] {
        return rows.controls.map((row, index) => index).filter(index => !this.isEmptyObject(rows.at(index).value));
    }

    private placeError(control: AbstractControl, key: string, value: any, configs: FieldConfig[]): boolean {
        const child = control.get([key]);
        const config = configs.find(item => item.name === key);
        if (child && 'controls' in child && this.hasNestedErrors(value)) {
            const rowConfigs = (config?.control as FormSetControlConfig)?.fields ?? configs;
            return this.placeErrors(child, value, rowConfigs);
        }
        const messages = this.flattenMessages(value);
        if (!messages.length) {
            return false;
        }
        const isLeaf = child && !('controls' in child);
        if (isLeaf && this.canShowServerError(config) && this.isMessageList(value)) {
            child.setErrors({ server: messages.join(' ') });
            child.markAsTouched();
        } else if (!isLeaf && this.isMessageList(value)) {
            this.formErrors.push(...messages);
        } else {
            this.formErrors.push(...messages.map(message => `${key} : ${message}`));
        }
        return true;
    }

    private hasNestedErrors(value: any): boolean {
        const isObject = item => item !== null && typeof item === 'object';
        return Array.isArray(value) ? value.some(isObject) : isObject(value);
    }

    private flattenMessages(value: any): string[] {
        if (typeof value === 'string') {
            return [value];
        }
        if (value !== null && typeof value === 'object') {
            return (Object.values(value) as any[]).reduce<string[]>((messages, item) => messages.concat(this.flattenMessages(item)), []);
        }
        return [];
    }

    /** Only these field templates render the `server` error; a foreign-key input shows it only with syncControlState. */
    private canShowServerError(config: FieldConfig): boolean {
        return !!config && config.isEditable !== false && !config.isHidden
            && (['text', 'number', 'date'].includes(config.type ?? 'text') || (config.type === 'foreignKey' && !!config.syncControlState));
    }

    private isMessageList(value: any): boolean {
        return ([] as any[]).concat(value).every(item => typeof item === 'string');
    }

    private clearServerErrors(control: AbstractControl): void {
        if ('controls' in control) {
            Object.values((control as UntypedFormGroup).controls).forEach(child => this.clearServerErrors(child));
        } else if (control.hasError('server')) {
            const { server, ...others } = control.errors;
            control.setErrors(Object.keys(others).length ? others : null);
        }
    }

    checkForPostSubmit() {
        let fields: FieldConfig[] = new Array();
        this.controlsConfig.forEach(config => {
            if (config.type === 'fieldset') {
                const ctrl = config.control as FieldSetControlConfig;
                fields = ctrl.fields.filter(f => f.postSubmitHookActions);
            } else {
                if (config.postSubmitHookActions) {
                    fields.push(config);
                }
            }
        });
        return fields;
    }

    updateForiegnKeyField(element, group: UntypedFormGroup = this.formGroup) {
        if (group.get(element.name) !== null &&
            group.get(element.name).value !== null &&
            typeof (group.get(element.name).value) !== 'string'
            && typeof (group.get(element.name).value) !== 'number') {
            group.get(element.name).patchValue(group.get(element.name).value[element.resolveValueFrom], { emitEvent: false });
            group.updateValueAndValidity();
        }
    }

    updateForiegnKeyMultipleField(element, group: UntypedFormGroup = this.formGroup): void {
        if (group.get([element.keyOnSearch]) !== null &&
            group.get([element.keyOnSearch]).value !== null &&
            typeof (group.get([element.keyOnSearch]).value[0]) !== 'string'
            && typeof (group.get([element.keyOnSearch]).value[0]) !== 'number') {
            group.get([element.keyOnSearch]).patchValue(
                group.get([element.keyOnSearch]).value.map(val => val[element.resolveValueFrom]),
                { emitEvent: false }
            );
            group.updateValueAndValidity();
        }
    }
    performAction(type) {
        switch (type) {
            case 'saveAndEdit':
                this.saveAndEdit();
                break;
            case 'saveAndAdd':
                this.saveAndAdd();
                break;
            case 'save':
                this.save();
                break;
            default:
                this.initialLoading = false;
        }
    }
    _onReset() {
        this.formGroup.reset();
        this.submit.emit({ reset: true });
    }

    openSnackBar(message: string, type: string) {
        const classes = ['result-snackbar'];
        if (type === 'success') {
            classes.push('success-bar');
        } else if (type === 'error') {
            classes.push('error-bar');
        } else {
            classes.push('others-bar');
        }
        this._snackBar.open(message, '', {
            duration: 5000,
            panelClass: classes
        });
    }

    getStyles(link) {
        if (link.style) {
            return JSON.parse(link.style);
        }
    }

    cancel(ref) {
        this.creationDialogRef.close(this.response);
    }

    ngOnDestroy() {
        this.id = null;
        this.subscriptions.unsubscribe();
        if (this.viewConfig.metadata.onDestroyFunction) {
            this.viewConfig.metadata.onDestroyFunction();
        }
    }
}
