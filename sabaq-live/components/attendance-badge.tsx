'use client';
import {CheckCircle2,HeartPulse,ShieldCheck,AlertTriangle,Clock3} from 'lucide-react';
import {attendanceLabels} from '../lib/attendance-values';
export function AttendanceBadge({status='unknown'}:{status?:string}){const Icon=status==='present'?CheckCircle2:status==='sick'?HeartPulse:status==='excused'?ShieldCheck:status==='unexcused'?AlertTriangle:Clock3;return <span className={`attendance-badge attendance-${status}`}><Icon size={14}/>{attendanceLabels[status]||attendanceLabels.unknown}</span>;}
