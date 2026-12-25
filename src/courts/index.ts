import type { CourtId } from '../core/types';
import type { CourtView, Quality } from '../core/api';
import { buildLagos } from './lagos';
import { buildRooftop } from './rooftop';
import { buildXmas } from './xmas';

/** Builds a complete outdoor court from code. Yields regularly so a loading screen keeps moving. */
export async function createCourt(id: CourtId, quality: Quality): Promise<CourtView> {
  const pause = () => new Promise<void>(r => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  return (id === 'lagos' ? buildLagos : id === 'rooftop' ? buildRooftop : buildXmas)(quality, pause);
}
