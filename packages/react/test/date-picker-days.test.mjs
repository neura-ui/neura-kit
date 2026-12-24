import { kit, replay } from './support/dates.mjs';
import { DATE_PICKER_TAGS, checkDatePickerState, datePickerFocus, datePickerStates } from '../../shared/test/date-pickers.mjs';

// The date picker against the Blade view as Alpine runs it (tests/fixtures/date-picker-days.json): a day, several or a range, words typed, the app's value.
replay(kit.DatePicker, datePickerStates('days'), { strings: DATE_PICKER_TAGS, focus: datePickerFocus, check: checkDatePickerState });
