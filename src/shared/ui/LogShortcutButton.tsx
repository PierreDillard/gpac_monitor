import { ComponentType, memo } from 'react';
import { StableNumber } from '@/utils/performance/StableNumber';

type LogShortcutButtonProps = {
  icon: ComponentType<{ className?: string }>;
  title: string;
  count?: number;
  colorClass: string;
  disabled?: boolean;
  onClick: () => void;
};

/**
 * Log shortcut button showing an icon and an optional count. Disabled when `disabled`
 * is true or, if `disabled` is not given, when `count` is zero or less.
 */
export const LogShortcutButton = memo<LogShortcutButtonProps>(
  ({ icon: Icon, title, count, colorClass, disabled, onClick }) => {
    const isDisabled = disabled ?? (count != null ? count <= 0 : false);

    return (
      <button
        onClick={onClick}
        disabled={isDisabled}
        title={title}
        aria-label={title}
        className={`flex items-center gap-2 px-3 py-1.5 rounded-md font-ui text-sm transition-none ${
          isDisabled
            ? 'opacity-50 cursor-not-allowed'
            : 'hover:bg-gray-800/60 cursor-pointer'
        }`}
      >
        <Icon
          className={`w-3.5 h-3.5 transition-none ${isDisabled ? 'text-gray-600' : colorClass}`}
        />
        {count != null && (
          <StableNumber
            value={count}
            className={`font-medium ${isDisabled ? 'text-gray-600' : colorClass}`}
          />
        )}
      </button>
    );
  },
  (prev, next) => prev.count === next.count && prev.disabled === next.disabled,
);

LogShortcutButton.displayName = 'LogShortcutButton';
