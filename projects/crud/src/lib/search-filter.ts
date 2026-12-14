import { HttpParams } from '@angular/common/http';

/** `searchParam: 'number|description'` matches either field (dynamic-rest OR filters). */
export function appendSearchFilters(params: HttpParams, searchParam: string, value: string): HttpParams {
    const fields = searchParam.split('|');
    const prefix = fields.length > 1 ? '|' : '';
    return fields.reduce((all, field) => all.append(`filter{${prefix}${field}.icontains}`, value.toLowerCase()), params);
}
