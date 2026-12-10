import React, { useCallback, useState, useMemo } from 'react';
import { OverlayScrollbarsComponent } from 'overlayscrollbars-react';
import { useAppDispatch, useAppSelector } from '@/shared/hooks/redux';
import { useOptimizedResize } from '@/shared/hooks/ui/useOptimizedResize';
import { widgetIcons } from './widgetIcons';
import WidgetErrorBoundary from './WidgetErrorBoundary';

import { LuX } from 'react-icons/lu';
import { removeWidget } from '@/shared/store/slices/widgetsSlice';

interface WidgetWrapperProps {
  id: string;
  children: React.ReactNode;
  className?: string;
  customActions?: React.ReactNode;
  statusBadge?: React.ReactNode;
  customTitle?: React.ReactNode;
}

// Memoized styles
const headerStyles = {
  base: 'flex items-center justify-between px-4 py-2 bg-monitor-app border-b border-gray-800 transition-colors hover:bg-gray-650',
  title: 'flex items-center gap-2',
  actions: 'flex items-center gap-2',
};

const WidgetWrapper = ({
  id,
  children,
  className = '',
  customActions,
  statusBadge,
  customTitle,
}: WidgetWrapperProps) => {
  const dispatch = useAppDispatch();
  const [isResizing, setIsResizing] = useState(false);

  // Get widget data from Redux
  const widget = useAppSelector((state) =>
    state.widgets.activeWidgets.find((w) => w.id === id),
  );

  // Get icon
  const iconDef = useMemo(() => {
    if (!widget?.type) return null;
    return widgetIcons[widget.type] || null;
  }, [widget?.type]);

  // Optimized resize hook
  const { ref: resizeRef } = useOptimizedResize({
    onResizeStart: () => setIsResizing(true),
    onResizeEnd: () => setIsResizing(false),
    debounce: 16, // ~60fps
    throttle: true,
  });

  const handleClose = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation();
      dispatch(removeWidget(id));
    },
    [dispatch, id],
  );

  //Memoized container classes with resize optimization
  const containerClasses = React.useMemo(() => {
    return [
      'flex flex-col h-full bg-foreground/10 overflow-hidden rounded-sm widget-anim',
      isResizing ? 'is-interacting pointer-events-none' : '',
      className,
    ]
      .filter(Boolean)
      .join(' ');
  }, [isResizing, className]);

  return (
    <div
      ref={resizeRef as React.RefObject<HTMLDivElement>}
      className={containerClasses}
    >
      <div
        className={`${headerStyles.base} cursor-grab widget-drag-handle bg-gray-900/70 flex justify-center`}
      >
        <div className={headerStyles.title}>
          {iconDef &&
            React.createElement(iconDef, {
              className: 'w-4 h-4 text-secondary font-ui',
            })}
          <h3 className="text-base font-medium font-ui text-secondary">
            {customTitle ?? widget?.title}
          </h3>
          {statusBadge && <div className="min-w-32 ">{statusBadge}</div>}
        </div>

        <div className={`${headerStyles.actions} no-drag`}>
          {customActions && (
            <div className="flex items-center gap-2 mr-2 border-r border-gray-600 pr-2">
              {customActions}
            </div>
          )}

          <button onClick={handleClose} title="Close widget" type="button">
            <LuX className="w-4 h-4" />
          </button>
        </div>
      </div>

      <OverlayScrollbarsComponent
        element="div"
        options={{ scrollbars: { autoHide: 'leave', autoHideDelay: 400 } }}
        className={`flex-1 bg-monitor-surface no-drag gpu-optimized ${isResizing ? 'contain-layout contain-style' : ''}`}
      >
        <WidgetErrorBoundary widgetTitle={widget?.title}>
          {children}
        </WidgetErrorBoundary>
      </OverlayScrollbarsComponent>
    </div>
  );
};

WidgetWrapper.displayName = 'WidgetWrapper';

export default React.memo(WidgetWrapper);
