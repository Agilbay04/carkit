import {ConfirmDialog} from '../../ConfirmDialog';
import {Icon} from '../../toolkit';
import { useState, type ReactNode } from 'react';
import { DndContext, DragOverlay, PointerSensor, pointerWithin, useDraggable, useDroppable, useSensor, useSensors } from '@dnd-kit/core';
import type { Application } from '../../db';
import { isJobStatus, JOB_STATUSES, jobStatusLabels, type JobStatus } from './jobs-data';
import { JobDeleteButton, JobCvLink, JobLetterLink, JobDate, JobStatusTag, editJobLabel } from './JobsTable';
import { useJobsText } from './jobs-locale';

function Lane({ status, count, children }: { status: JobStatus; count: number; children: ReactNode }) {
  const { lang, t } = useJobsText();
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return <section className="jobs-lane" ref={setNodeRef} data-stage={status} data-over={isOver || undefined}
    aria-label={t.fill('{status} ({count})', { status: jobStatusLabels(lang)[status], count })}>
    <header><h3><JobStatusTag status={status} /></h3><span aria-hidden="true">{count}</span></header>
    {children}
    {!count && <p className="jobs-lane-empty">{t('Belum ada lamaran di tahap ini')}</p>}
  </section>;
}

function JobCard({ job, cv, letter, busy, edit, remove }: {
  job: Application; cv?: string; letter?:string; busy: boolean;
  remove: (job: Application) => void;
  edit: (job: Application) => void;
}) {
  const { lang, t } = useJobsText();
  const [actions,setActions]=useState(false);
  const { isDragging, setNodeRef, setActivatorNodeRef, listeners } = useDraggable({ id: job.id, disabled: busy });
  return <article className="jobs-board-card" ref={setNodeRef} data-dragging={isDragging || undefined}>
    <div className="jobs-card-title">
      <button type="button" className="jobs-title-button" onClick={() => edit(job)} aria-label={editJobLabel(t, job)}>{job.position}</button>
      <button type="button" className="button icon-button jobs-card-menu" aria-haspopup="dialog" aria-expanded={actions} disabled={busy} title={lang==='en'?'More actions':'Aksi lainnya'} aria-label={`${lang==='en'?'Actions for':'Aksi untuk'} ${job.position}`} onClick={()=>setActions(true)}><Icon name="more" size={18}/></button>
    </div>
    <p>{job.company}</p>
    {(job.appliedDate || cv || letter) && <p className="jobs-card-meta">
      {job.appliedDate && <JobDate value={job.appliedDate} />}
      {job.cvId && cv && <span>{t('CV:')} <JobCvLink id={job.cvId} title={cv} /></span>}
      {job.letterId && letter && <span>{lang==='en'?'Letter:':'Surat:'} <JobLetterLink id={job.letterId} title={letter}/></span>}
    </p>}
    <span className="jobs-grip" aria-hidden="true" title={t('Seret ke status lain')} ref={setActivatorNodeRef} {...listeners}>⠿</span>
    {actions&&<ConfirmDialog title={lang==='en'?'Application actions':'Aksi lamaran'} cancel={()=>setActions(false)} actions={<>
      <button className="button" type="button" onClick={()=>setActions(false)}>{t('Batal')}</button>
      <button className="button" type="button" onClick={()=>{setActions(false);edit(job);}}>{t('Ubah lamaran')}</button>
      <JobDeleteButton job={job} disabled={busy} onDelete={()=>{setActions(false);remove(job);}}/>
    </>}><p><strong>{job.position}</strong> · {job.company}</p></ConfirmDialog>}
  </article>;
}

export default function JobsBoard({ jobs, cvTitles, letterTitles, busy, edit, move, remove }: {
  jobs: Application[]; cvTitles: ReadonlyMap<string, string>; letterTitles?:ReadonlyMap<string,string>; busy: boolean;
  remove: (job: Application) => void;
  edit: (job: Application) => void; move: (job: Application, status: JobStatus) => Promise<boolean>;
}) {
  const { t, lang } = useJobsText();
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const [dragged, setDragged] = useState<Application>();
  return <>
    <p className="jobs-board-help">{lang==='en'?'Scroll the board to see every stage. Drag the handle to move a card.':'Geser papan untuk melihat semua tahap. Seret pegangan kartu untuk memindahkannya.'}</p>
    <DndContext sensors={sensors} collisionDetection={pointerWithin}
      accessibility={{
        screenReaderInstructions: { draggable: lang==='en'?'Open the application editor to change status with the keyboard.':'Buka formulir lamaran untuk mengubah status dengan keyboard.' },
        announcements: { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined },
      }}
      onDragStart={({ active }) => setDragged(jobs.find(job => job.id === active.id))}
      onDragCancel={() => setDragged(undefined)}
      onDragEnd={({ active, over }) => {
        setDragged(undefined);
        const job = jobs.find(item => item.id === active.id);
        if (job && isJobStatus(over?.id) && job.status !== over.id) void move(job, over.id);
      }}>
      <div className="jobs-board" role="region" aria-label={t('Papan status lamaran')} tabIndex={0}>
        {JOB_STATUSES.map(status => {
          const laneJobs = jobs.filter(job => job.status === status);
          return <Lane key={status} status={status} count={laneJobs.length}>
            {laneJobs.map(job => <JobCard key={job.id} job={job} busy={busy} letter={job.letterId?letterTitles?.get(job.letterId):undefined} cv={job.cvId ? cvTitles.get(job.cvId) : undefined} edit={edit} remove={remove} />)}
          </Lane>;
        })}
      </div>
      <DragOverlay dropAnimation={null}>{dragged && <div className="jobs-board-card jobs-drag-preview" aria-hidden="true"><strong>{dragged.position}</strong><p>{dragged.company}</p></div>}</DragOverlay>
    </DndContext>
  </>;
}