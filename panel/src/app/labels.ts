import { Pipe, PipeTransform } from '@angular/core';
import type { Action } from './api';

/** LAB_MANAGER -> Lab manager */
@Pipe({ name: 'label' })
export class LabelPipe implements PipeTransform {
  transform(value: string | string[]): string {
    if (Array.isArray(value)) return value.length ? value.map((v) => this.transform(v)).join(' or ') : 'Nobody, runs at once';
    const text = value.replaceAll('_', ' ').toLowerCase();
    return text.charAt(0).toUpperCase() + text.slice(1);
  }
}

@Pipe({ name: 'title' })
export class ActionTitlePipe implements PipeTransform {
  transform(a: Action): string {
    if (a.type === 'REGISTER_SAMPLE') return `Register a ${a.matrix?.toLowerCase()} sample for ${a.client}`;
    return `Move ${a.sampleCode} to ${new LabelPipe().transform(a.targetStatus!).toLowerCase()}`;
  }
}
