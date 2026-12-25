// Clips of the personality poses (src/data/poses.ts), by id. Two halves of the family in two files.
import type { PoseId } from '../data/poses';
import type { Clip } from './channels';
import { POSES_A } from './clipsPoseA';
import { POSES_B } from './clipsPoseB';

export const POSE_CLIPS: Record<PoseId, Clip> = { ...POSES_A, ...POSES_B };
