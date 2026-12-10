import {TranslatePipe} from "@ngx-translate/core";
import { Component, Input, OnInit, forwardRef, ChangeDetectionStrategy } from '@angular/core';
import { NgClass } from "@angular/common";
import { MarkdownComponent } from "ngx-markdown";
import { FormGroup, NG_VALUE_ACCESSOR } from '@angular/forms';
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
    providers: [
        {
            provide: NG_VALUE_ACCESSOR,
            useExisting: forwardRef(() => UsageSpecSummaryComponent),
            multi: true
        }
    ],
    templateUrl: './usage-spec-summary.component.html',
    changeDetection: ChangeDetectionStrategy.Eager,
    styleUrl: './usage-spec-summary.component.css'
})
export class UsageSpecSummaryComponent implements OnInit {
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

  async ngOnInit() {
    console.log('--- INFO SUMMARY')
    console.log(this.usageSpecForm)
    console.log(this.usageSpecForm.get('generalInfo')?.get('name')?.value)
    console.log(this.usageSpecForm.get('metrics')?.value)
  }

  hasLongWord(str: string | null | undefined, threshold = 20) {
    if(str){
      return str.split(/\s+/).some(word => word.length > threshold);
    } else {
      return false
    }
  }

}
