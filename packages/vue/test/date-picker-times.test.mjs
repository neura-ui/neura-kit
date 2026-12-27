import { kit, replay } from './support/dates.mjs';
import { DATE_PICKER_TAGS, checkDatePickerState, datePickerFocus, datePickerStates } from '../../shared/test/date-pickers.mjs';

// The date picker against the Blade view as Alpine runs it (tests/fixtures/date-picker-times.json): with `time`: a day and its time in one value.
replay(kit.DatePicker, datePickerStates('times'), { strings: DATE_PICKER_TAGS, focus: datePickerFocus, check: checkDatePickerState });
