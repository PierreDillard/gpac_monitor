import type { PIDproperties } from '@/types/domain/gpac/filter-stats';
import type { GpacStreamType } from '@/types/domain/gpac/stream-types';

/**
 * Overwrites the named format fields of each input PID, in place, with the
 * matching values of its `properties` map; a missing or null property keeps
 * the existing field.
 */
export function hydrateIpidFields(ipids: Record<string, PIDproperties>): void {
  for (const k of Object.keys(ipids)) {
    const pid = ipids[k];
    const props = pid.properties;
    if (!props) continue;

    pid.codec = (props['CodecID']?.value as string) ?? pid.codec;
    pid.type = (props['StreamType']?.value as GpacStreamType) ?? pid.type;
    pid.width = (props['Width']?.value as number) ?? pid.width;
    pid.height = (props['Height']?.value as number) ?? pid.height;
    pid.pixelformat =
      (props['PixelFormat']?.value as string) ?? pid.pixelformat;
    pid.timescale = (props['Timescale']?.value as number) ?? pid.timescale;
    pid.samplerate = (props['SampleRate']?.value as number) ?? pid.samplerate;
    pid.channels = (props['NumChannels']?.value as number) ?? pid.channels;
    pid.bitrate = (props['Bitrate']?.value as number) ?? pid.bitrate;
  }
}
