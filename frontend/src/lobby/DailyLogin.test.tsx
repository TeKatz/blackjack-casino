import {describe,it,expect} from 'vitest';
import {renderToStaticMarkup} from 'react-dom/server';
import {DailyLogin} from './DailyLogin';
import {fallbackLobby} from './lobbyBridge';

const props={onClaim:()=>{},onToggle:()=>{},expanded:true,motionEnabled:true};
describe('Premium daily login presentation',()=>{
  it('renders every native reward with the original coin-flight anchor and one actionable claim',()=>{
    const html=renderToStaticMarkup(<DailyLogin {...props} data={fallbackLobby}/>);
    expect(html.match(/data-daily-reward-day="/g)).toHaveLength(7);
    expect(html).toContain('data-daily-reward-day="1" data-state="ready"');
    expect(html).toContain('aria-current="step"');
    expect(html).toContain('CLAIM REWARD');
    expect(html).not.toContain('disabled=""');
    expect(html).toContain('aria-valuenow="0"');
    expect(html).toContain('$4,000.00');
    expect(html).toContain('Epic pack');
  });
  it('retains the claimed day and correctly previews day one after finishing day seven',()=>{
    const dailyLogin={...fallbackLobby.dailyLogin,canClaim:false,claimedToday:true,totalClaims:7,activeStep:7,nextStep:1,cycleCompletedSteps:7,activeReward:'$4,000.00',nextReward:'$1,000.00'};
    const html=renderToStaticMarkup(<DailyLogin {...props} expanded={false} motionEnabled={false} data={{...fallbackLobby,dailyLogin,language:'de'}}/>);
    expect(html).toContain('data-motion="false"');
    expect(html).toContain('aria-valuenow="7"');
    expect(html).toContain('data-daily-reward-day="7" data-state="today"');
    expect(html).toContain('data-daily-reward-day="1" data-state="claimed"');
    expect(html).toContain('Deine nächste Belohnung');
    expect(html).toContain('HEUTE ABGEHOLT');
    expect(html).toContain('disabled=""');
    expect(html.match(/hidden=""/g)).toHaveLength(5);
    expect(html).not.toContain('aria-current="step"');
  });
  it('distinguishes the actual next step from later rewards without fabricating a streak',()=>{
    const dailyLogin={...fallbackLobby.dailyLogin,canClaim:false,claimedToday:true,totalClaims:3,activeStep:3,nextStep:4,cycleCompletedSteps:3,nextReward:'$2,500.00'};
    const html=renderToStaticMarkup(<DailyLogin {...props} data={{...fallbackLobby,dailyLogin}}/>);
    expect(html).toContain('data-daily-reward-day="3" data-state="today"');
    expect(html).toContain('data-daily-reward-day="4" data-state="next"');
    expect(html).toContain('data-daily-reward-day="5" data-state="upcoming"');
    expect(html).toContain('No streaks, no pressure.');
  });
});
