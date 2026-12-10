import {TranslatePipe} from "@ngx-translate/core";
import { Component, Input, ChangeDetectionStrategy } from '@angular/core';
import { NgClass } from "@angular/common";
import { MarkdownComponent } from "ngx-markdown";
import { FormGroup } from '@angular/forms';
import { TableColumn } from 'src/app/models/table-column.model';
import { TableInputComponent } from 'src/app/shared/forms/table-input/table-input.component';

import { UsageMetric } from '../usage-spec-metrics/usage-spec-metrics.component';

@Component({
    selector: 'usage-spec-summary',
    imports: [
    TranslatePipe,
    MarkdownComponent,
    NgClass,
    TableInputComponent
],
    templateUrl: './usage-spec-summary.component.html',
    changeDetection: ChangeDetectionStrategy.OnPush,
    styleUrl: './usage-spec-summary.component.css'
})
export class UsageSpecSummaryComponent {
  @Input() usageSpecForm!: FormGroup;

  metricColumns: TableColumn<UsageMetric>[] = [
    {
      header: 'USAGE_SPECS._name',
      getValue: (metric: UsageMetric) => metric.name,
      cellClass: (metric: UsageMetric) => this.hasLongWord(metric.name, 20) ? 'break-all' : 'break-words',
    },
    {
      header: 'USAGE_SPECS._description',
      hideOnMobile: true,
      getValue: (metric: UsageMetric) => metric.description,
      cellClass: (metric: UsageMetric) => this.hasLongWord(metric.description, 20) ? 'break-all' : 'break-words',
    },
  ];

  hasLongWord(str: string | null | undefined, threshold = 20) {
    if(str){
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

}
