import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {HotlinePhone} from './HotlinePhone';
import {initialStory,storyReducer,storyMail,unreadMail,HOTLINE_PASSWORD,AUTH_LOAD_MS,SUPERVISOR_MAIL_DELAY,SUPERVISOR_NUMBER,CALL_CONNECT_MS} from './hotlineStory';
describe('Hotline first shift',()=>{
 it('starts with three unread mails, including the assigned password',()=>{
  const s=initialStory();expect(unreadMail(s)).toBe(3);expect(storyMail(s).find(m=>m.id==='it')?.bodyDe).toContain(HOTLINE_PASSWORD);
  const read=storyReducer(s,{type:'read',id:'it'});expect(unreadMail(read)).toBe(2);
  expect(unreadMail(storyReducer(read,{type:'move',id:'welcome',folder:'archive'}))).toBe(1);
 });
 it('requires the correct password and delivers a single supervisor mail ten seconds after login',()=>{
  const s=initialStory();expect(storyReducer(s,{type:'login',password:'wrong',now:100})).toBe(s);
  expect(storyReducer(s,{type:'tick',now:99999})).toBe(s);
  const logged=storyReducer(s,{type:'login',password:HOTLINE_PASSWORD,now:100});
  expect(storyReducer(logged,{type:'login',password:HOTLINE_PASSWORD,now:5000})).toBe(logged);
  expect(storyReducer(logged,{type:'tick',now:100+SUPERVISOR_MAIL_DELAY-1})).toBe(logged);
  const delivered=storyReducer(logged,{type:'tick',now:100+SUPERVISOR_MAIL_DELAY});
  expect(storyMail(delivered).filter(m=>m.id==='supervisor')).toHaveLength(1);
  expect(unreadMail(delivered)).toBe(4);
  expect(storyReducer(delivered,{type:'tick',now:50000})).toBe(delivered);
 });
 it('supports dialing and reaching the supervisor only after the instruction arrives',()=>{
  let s=storyReducer(initialStory(),{type:'login',password:HOTLINE_PASSWORD,now:100});
  expect(storyReducer(s,{type:'dial',number:SUPERVISOR_NUMBER,now:100+AUTH_LOAD_MS-1})).toBe(s);
  s=storyReducer(s,{type:'tick',now:10100});
  s=storyReducer(s,{type:'dial',number:'999',now:10200});
  s=storyReducer(s,{type:'tick',now:10200+CALL_CONNECT_MS});
  expect(s.call?.status).toBe('unavailable');
  s=storyReducer(s,{type:'hangup'});
  s=storyReducer(s,{type:'dial',number:SUPERVISOR_NUMBER,now:13000});
  s=storyReducer(s,{type:'tick',now:13000+CALL_CONNECT_MS});
  expect(s.call?.status).toBe('connected');expect(s.supervisorReached).toBe(true);
  s=storyReducer(s,{type:'hangup'});expect(s.supervisorReached).toBe(true);
 });
 it('provides a queue and accepts future scripted customer calls without duplicating them',()=>{
  let s=storyReducer(initialStory(),{type:'login',password:HOTLINE_PASSWORD,now:100});
  const call={id:'test',caller:'Test caller',number:'123'};
  s=storyReducer(s,{type:'incoming',call});expect(storyReducer(s,{type:'incoming',call})).toBe(s);
  s=storyReducer(s,{type:'accept',id:'test',now:1000});expect(s.incoming).toHaveLength(0);expect(s.call?.direction).toBe('incoming');
 });
 it('renders the login with a fixed employee name and password field',()=>{
  const markup=renderToStaticMarkup(<HotlinePhone language="de" story={initialStory()} dispatch={()=>{}}/>);
  expect(markup).toContain('Alex Morgan');expect(markup).toContain('type="password"');expect(markup).toContain('Anmelden');expect(markup).not.toContain(HOTLINE_PASSWORD);
 });
});
