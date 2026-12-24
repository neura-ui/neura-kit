import { kit, replay } from './support/dates.mjs';
import { RECURRENCE_TAGS, checkRecurrenceState, recurrenceEvents, recurrenceFocus, recurrenceStates } from '../../shared/test/recurrences.mjs';

// The recurrence editor against the Blade view as Alpine runs it (tests/fixtures/recurrence-app.json): the app's value.
replay(kit.Recurrence, recurrenceStates('app'), { strings: RECURRENCE_TAGS, focus: recurrenceFocus, check: checkRecurrenceState, listen: recurrenceEvents });
