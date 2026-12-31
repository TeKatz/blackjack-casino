import {useState} from 'react';
import {DeepwellIcon} from './DeepwellWorkshop';
import type {DeepwellCommand,Language,SlotCard} from './protocol';

export function ExpeditionSlots({slots,language,starting,send,close}:{
  slots:SlotCard[]; language:Language; starting:boolean; send:(action:DeepwellCommand)=>void; close:()=>void;
}) {
  const t = (en:string,de:string)=>language==='de'?de:en;
  const [edit,setEdit] = useState<{slot:number; kind:'new'|'rename'|'delete'; name:string}|null>(null);
  const locale = language==='de'?'de-DE':'en-GB';
  const nameFor = (slot:SlotCard)=>slot.name ?? `${t('Expedition','Expedition')} ${slot.id}`;
  const selected = slots.find(slot=>slot.id===edit?.slot);
  const noFreeSlot = slots.every(slot=>slot.status!=='empty');
  return <section className="dw-dialog dw-panel dw-expedition-slots" role="dialog" aria-modal="true" aria-labelledby="dw-slot-title">
    <header className="dw-panel-head"><h2 id="dw-slot-title">{starting?t('Start an expedition','Expedition beginnen'):t('Expeditions','Expeditionen')}</h2>
      <button type="button" onClick={close}>{t('Back','Zurück')}</button></header>
    <div className="dw-scroll" tabIndex={0}>
      <ul className="dw-slot-cards">{slots.map(slot=>{
        const valid=slot.status==='valid', empty=slot.status==='empty';
        const minutes=Math.floor((slot.activeTicks ?? 0)/1200);
        const duration=`${String(Math.floor(minutes/60)).padStart(2,'0')}:${String(minutes%60).padStart(2,'0')}`;
        return <li key={slot.id} className="dw-upgrade" data-slot-card={slot.id} data-last={slot.lastActive}>
          <div className="dw-part-title"><DeepwellIcon id={valid?'pack':'survey'}/><h3>{empty?t('Empty slot','Freier Speicherplatz'):nameFor(slot)}</h3></div>
          {slot.lastActive && <span className="dw-new-badge">{t('Last active','Zuletzt aktiv')}</span>}
          {valid ? <dl>
            <div><dt>{t('Active time','Aktive Spielzeit')}</dt><dd>{duration}</dd></div>
            <div><dt>{t('Maximum depth','Maximale Tiefe')}</dt><dd>{slot.maxDepth} m</dd></div>
            <div><dt>{t('Last save','Letzter Speicherstand')}</dt><dd>{slot.savedAt && new Date(slot.savedAt).toLocaleString(locale,{dateStyle:'medium',timeStyle:'short'})}</dd></div>
          </dl> : <p>{empty?`${t('Slot','Platz')} ${slot.id}`:slot.status==='invalid'
            ? t('Unreadable or unsupported save.','Spielstand unlesbar oder nicht unterstützt.')
            : t('Profile storage is unavailable.','Profilspeicher ist nicht verfügbar.')}</p>}
          {valid && slot.partialTime && <small>{t('Time recorded since the Depths update.','Spielzeit seit dem Depths-Update erfasst.')}</small>}
          <div className="dw-actions">
            {valid && !starting && <button className="dw-primary" data-slot-continue={slot.id} onClick={()=>send({command:'continue',slot:slot.id})}>{t('Continue','Fortsetzen')}</button>}
            {(empty || starting && noFreeSlot && slot.status!=='unavailable') && <button className={empty?'dw-primary':''} data-slot-new={slot.id}
              onClick={()=>setEdit({slot:slot.id,kind:'new',name:empty?nameFor(slot):`Expedition ${slot.id}`})}>
              {empty?t('Start here','Hier beginnen'):t('Replace expedition','Expedition ersetzen')}</button>}
            {valid && <button onClick={()=>setEdit({slot:slot.id,kind:'rename',name:nameFor(slot)})}>{t('Rename','Umbenennen')}</button>}
            {!empty && slot.status!=='unavailable' && <button className="dw-danger" onClick={()=>setEdit({slot:slot.id,kind:'delete',name:nameFor(slot)})}>{t('Delete','Löschen')}</button>}
          </div>
        </li>;
      })}</ul>
      {edit && selected && <form className="dw-slot-edit" onSubmit={event=>{
        event.preventDefault();
        if (edit.kind==='delete') send({command:'slot-delete',slot:edit.slot,expected:nameFor(selected),confirmed:true});
        else send({command:edit.kind==='new'?'new':'slot-rename',slot:edit.slot,name:edit.name.trim(),confirmed:selected.status!=='empty'});
        setEdit(null);
      }}>
        <h3>{edit.kind==='delete'?`${t('Delete','Löschen')}: ${nameFor(selected)}`
          : edit.kind==='new' && selected.status!=='empty'?`${t('Replace','Ersetzen')}: ${nameFor(selected)}`
          : t('Expedition name','Name der Expedition')}</h3>
        {edit.kind==='delete' ? <p>{t('This removes the selected expedition from this profile.','Das löscht die gewählte Expedition aus diesem Profil.')}</p>
          : <label>{t('Name','Name')} <input autoFocus maxLength={40} required value={edit.name} onChange={event=>setEdit({...edit,name:event.target.value})}/></label>}
        <div className="dw-actions">
          <button type="button" onClick={()=>setEdit(null)}>{t('Cancel','Abbrechen')}</button>
          <button type="submit" data-slot-confirm={edit.kind} className={edit.kind==='delete'?'dw-danger':'dw-primary'} disabled={!edit.name.trim()}>
            {edit.kind==='delete'?t('Delete expedition','Expedition löschen'):edit.kind==='rename'?t('Save name','Name speichern'):t('Start expedition','Expedition starten')}</button>
        </div>
      </form>}
    </div>
  </section>;
}
