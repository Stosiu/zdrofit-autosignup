import {
  createPrompt,
  useState,
  useKeypress,
  usePrefix,
  usePagination,
  useMemo,
  isDownKey,
  isEnterKey,
  isUpKey,
  Separator,
  makeTheme,
} from '@inquirer/core';
import { styleText } from 'node:util';
import figures from '@inquirer/figures';
import { formatDateLabel, statusColor, pad } from './class-display.js';
import { quit } from './quit-listener.js';
import type { ClassItem } from '~/core/types.js';

const QUEUE_VALUE = Symbol('queue');
const BACK_VALUE = Symbol('back');
export type ClassSearchResult = number | typeof QUEUE_VALUE | typeof BACK_VALUE;
export { QUEUE_VALUE, BACK_VALUE as CLASS_BACK_VALUE };

interface ClassSearchConfig {
  message: string;
  classes: ClassItem[];
  clubName?: string;
  pageSize?: number;
  theme?: object;
}

type NormalizedChoice = {
  value: ClassSearchResult;
  name: string;
  disabled: false;
};

function isSelectable(item: NormalizedChoice | Separator): item is NormalizedChoice {
  return !Separator.isSeparator(item);
}

const COL_TIME = 5;
const COL_NAME = 38;
const COL_STATUS = 14;

function formatChoice(c: ClassItem): string {
  const time = new Date(c.StartTime).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const spots = `${c.BookingIndicator.Available}/${c.BookingIndicator.Limit}`;
  const colorFn = statusColor(c.Status);
  return `${pad(time, COL_TIME)}  ${pad(c.Name, COL_NAME)}  ${colorFn(pad(c.Status, COL_STATUS))} ${styleText('dim', spots)}`;
}

function tableHeader(): string {
  return styleText('dim', `  ${pad('Time', COL_TIME)}  ${pad('Name', COL_NAME)}  ${pad('Status', COL_STATUS)} Spots`);
}

function tableDivider(): string {
  return styleText('dim', `  ${'─'.repeat(COL_TIME)}  ${'─'.repeat(COL_NAME)}  ${'─'.repeat(COL_STATUS)} ${'─'.repeat(5)}`);
}

function getDateKey(c: ClassItem): string {
  return new Date(c.StartTime).toISOString().slice(0, 10);
}

const searchTheme = {
  icon: { cursor: figures.pointer },
  style: {
    searchTerm: (text: string) => styleText('cyan', text),
    keysHelpTip: (keys: [string, string][]) =>
      keys
        .map(([key, action]) => `${styleText('bold', key)} ${styleText('dim', action)}`)
        .join(styleText('dim', ' \u2022 ')),
  },
};

export const classSearch = createPrompt<ClassSearchResult, ClassSearchConfig>((config, done) => {
  const { pageSize = 10 } = config;
  const theme = makeTheme(searchTheme, config.theme);

  const sortedDates = useMemo(() => {
    const dateSet = new Set(config.classes.map(getDateKey));
    return [...dateSet].sort();
  }, [config.classes]);

  const todayKey = new Date().toISOString().slice(0, 10);
  const defaultDateIdx = Math.max(0, sortedDates.indexOf(todayKey));

  const [dateIdx, setDateIdx] = useState(defaultDateIdx);
  const [searchTerm, setSearchTerm] = useState('');
  const [status, setStatus] = useState<'idle' | 'done'>('idle');
  const prefix = usePrefix({ status, theme });

  const currentDate = sortedDates[dateIdx]!;
  const dateLabel = formatDateLabel(new Date(currentDate + 'T12:00:00'));

  const items = useMemo<(NormalizedChoice | Separator)[]>(() => {
    const dateClasses = config.classes.filter((c) => getDateKey(c) === currentDate);
    let filtered = dateClasses;
    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      filtered = dateClasses.filter((c) => c.Name.toLowerCase().includes(lower));
    }
    const choices: (NormalizedChoice | Separator)[] = filtered.map((c) => ({
      value: c.Id as ClassSearchResult,
      name: formatChoice(c),
      disabled: false as const,
    }));
    choices.push(new Separator());
    choices.push({ value: QUEUE_VALUE, name: 'Queue & quit', disabled: false as const });
    return choices;
  }, [currentDate, searchTerm, config.classes]);

  const bounds = useMemo(() => {
    const first = items.findIndex(isSelectable);
    let last = -1;
    for (let i = items.length - 1; i >= 0; i--) {
      if (isSelectable(items[i]!)) { last = i; break; }
    }
    return { first, last };
  }, [items]);

  const [active = bounds.first, setActive] = useState<number | undefined>();

  const selectedChoice = isSelectable(items[active]!) ? items[active] : undefined;

  useKeypress((_key, rl) => {
    if (isEnterKey(_key)) {
      if (selectedChoice) {
        setStatus('done');
        done(selectedChoice.value);
      }
      return;
    }

    if (_key.name === 'escape') {
      if (searchTerm) {
        setSearchTerm('');
        rl.clearLine(0);
        setActive(undefined);
      } else {
        quit();
      }
      return;
    }

    if (_key.name === 'backspace' && !searchTerm) {
      setStatus('done');
      done(BACK_VALUE);
      return;
    }

    if (_key.name === 'left') {
      if (dateIdx > 0) {
        setDateIdx(dateIdx - 1);
        setActive(undefined);
      }
      return;
    }
    if (_key.name === 'right') {
      if (dateIdx < sortedDates.length - 1) {
        setDateIdx(dateIdx + 1);
        setActive(undefined);
      }
      return;
    }

    if (isUpKey(_key) || isDownKey(_key)) {
      rl.clearLine(0);
      if ((isUpKey(_key) && active !== bounds.first) || (isDownKey(_key) && active !== bounds.last)) {
        const offset = isUpKey(_key) ? -1 : 1;
        let next = active;
        do {
          next = (next + offset + items.length) % items.length;
        } while (!isSelectable(items[next]!));
        setActive(next);
      }
      return;
    }

    setSearchTerm(rl.line);
    setActive(undefined);
  });

  if (status === 'done' && selectedChoice) {
    const label = selectedChoice.value === QUEUE_VALUE ? 'Queue & quit' : selectedChoice.name;
    return [prefix, theme.style.message(config.message, status), theme.style.answer(label)]
      .filter(Boolean)
      .join(' ')
      .trimEnd();
  }

  const dateNav = `${dateIdx > 0 ? '\u25C0 ' : '  '}${dateLabel}${dateIdx < sortedDates.length - 1 ? ' \u25B6' : ''}`;

  const page = usePagination({
    items,
    active,
    renderItem({ item, isActive }) {
      if (Separator.isSeparator(item)) {
        return ` ${item.separator}`;
      }
      const color = isActive ? theme.style.highlight : (x: string) => x;
      const cursor = isActive ? theme.icon.cursor : ' ';
      return color(`${cursor} ${item.name}`);
    },
    pageSize,
    loop: false,
  });

  const searchStr = searchTerm
    ? `${styleText('dim', '/ filter:')} ${theme.style.searchTerm(searchTerm)}`
    : styleText('dim', '/ type to filter');
  const clubStr = config.clubName ? styleText('cyan', `@ ${config.clubName}`) : '';
  const header = [prefix, theme.style.message(config.message, status), dateNav, clubStr]
    .filter(Boolean)
    .join('  ');
  const headerWithSearch = `${header}  ${searchStr}`;

  const helpLine = theme.style.keysHelpTip([
    ['\u2190\u2192', 'date'],
    ['\u2191\u2193', 'navigate'],
    ['\u23CE', 'select'],
    ['bksp', 'back'],
    ['esc', searchTerm ? 'clear' : 'quit'],
  ]);

  const body = [tableHeader(), tableDivider(), page, ' ', helpLine].filter(Boolean).join('\n').trimEnd();
  return [headerWithSearch, body];
});
