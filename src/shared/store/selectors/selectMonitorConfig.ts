import type { RootState } from '../index';
import type { PreviewKeyframeRate } from '../slices/monitorConfigSlice';
import { PREVIEW_MIN_WS_PROTOCOL_VERSION } from '@/services/ws/protocolVersion';

export const selectPreviewMaxKeyframesPerSec = (
  state: RootState,
): PreviewKeyframeRate => state.monitorConfig.previewMaxKeyframesPerSec;

export const selectIsPreviewSupported = (state: RootState): boolean => {
  const version = state.monitorConfig.serverProtocolVersion;
  return version !== undefined && version >= PREVIEW_MIN_WS_PROTOCOL_VERSION;
};
