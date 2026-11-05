import type { Cutscene } from '../../story/cutscene';

/**
 * Every cutscene in the game, in campaign order. Writing rules (see design doc):
 * office life applied to biology, one joke per line, short lines, nothing gross.
 * `beat` lines are storyboard notes for the shot that will play there.
 */

export const INTRO: Cutscene = {
  id: 'intro',
  steps: [
    { type: 'narrate', text: '4 billion years ago, Life started a company.' },
    { type: 'narrate', text: 'Business was booming.' },
    { type: 'narrate', text: 'Turnover was 100%.' },
    {
      type: 'beat',
      text: 'Deep sea, a hydrothermal vent. A tiny bubble of fat wobbles loose from the rock and blinks.',
    },
    { type: 'say', speaker: 'you', text: '...', mood: 'surprised' },
    {
      type: 'say',
      speaker: 'hr',
      text: 'Hi! Welcome to Life, Inc.! You’ve been hired!',
      mood: 'happy',
    },
    { type: 'say', speaker: 'you', text: '?', mood: 'surprised' },
    {
      type: 'say',
      speaker: 'hr',
      text: 'No need to apply. Nobody applies. Your first shift starts now.',
      mood: 'happy',
    },
    { type: 'say', speaker: 'hr', text: 'Job title: “goo”. Benefits: being alive. Good luck!' },
    { type: 'card', title: 'Act 1 · Onboarding', subtitle: 'The Hydrothermal Vent' },
  ],
};

export const AFTER_ACT1: Cutscene = {
  id: 'after-act1',
  steps: [
    {
      type: 'beat',
      text: 'The Recruiter deflates. Behind it, a small orange bean floats, minding its own business.',
    },
    { type: 'say', speaker: 'mito', text: 'Don’t even think about it.', mood: 'annoyed' },
    { type: 'beat', text: 'You engulf it. A muffled thump from inside.' },
    {
      type: 'say',
      speaker: 'mito',
      text: 'Wow. Okay. Great. I live in here now.',
      mood: 'annoyed',
    },
    {
      type: 'say',
      speaker: 'mito',
      text: 'For the record: I am the powerhouse of the cell. You’re welcome.',
      mood: 'smug',
    },
    {
      type: 'say',
      speaker: 'hr',
      text: 'Congrats on your first acquisition! You’re a Eukaryote now!',
      mood: 'happy',
    },
    {
      type: 'beat',
      text: 'ZOOM OUT: the whole vent shrinks to a speck on the sea floor, then washes up a beach.',
    },
    { type: 'card', title: 'Promoted', subtitle: 'Intern → Associate' },
    { type: 'card', title: 'Act 2 · Probation', subtitle: 'The Tide Pool' },
    {
      type: 'beat',
      text: 'A tide pool. Sunlight. A chubby eight-legged creature leans on a pebble.',
    },
    {
      type: 'say',
      speaker: 'gary',
      text: 'Ah. The new hire. Gary. Tardigrade. 500 million years in this department.',
      mood: 'smug',
    },
    {
      type: 'say',
      speaker: 'gary',
      text: 'I can’t die. I can’t be fired. I also can’t be promoted. Separate complaint.',
    },
    { type: 'say', speaker: 'mito', text: 'He seems like a lot.', mood: 'annoyed' },
  ],
};

export const AFTER_ACT2: Cutscene = {
  id: 'after-act2',
  steps: [
    { type: 'beat', text: 'Gary is pinned under a rock. He is fine. He is always fine.' },
    {
      type: 'say',
      speaker: 'gary',
      text: 'This changes nothing. See you at the next review.',
      mood: 'annoyed',
    },
    { type: 'say', speaker: 'mito', text: 'He won’t. Probably. Ugh. He will.' },
    {
      type: 'beat',
      text: 'A wave sweeps you into a green leaf floating on the pool. You sink inside it.',
    },
    {
      type: 'say',
      speaker: 'hr',
      text: 'Great news! You’ve been transferred to Facilities!',
      mood: 'happy',
    },
    { type: 'card', title: 'Promoted', subtitle: 'Associate → Senior Associate' },
    { type: 'card', title: 'Act 3 · Facilities', subtitle: 'Inside a Leaf' },
  ],
};

export const AFTER_ACT3: Cutscene = {
  id: 'after-act3',
  steps: [
    { type: 'beat', text: 'The Stomata Guard snaps shut for good. You glow faintly green.' },
    {
      type: 'say',
      speaker: 'mito',
      text: 'You photosynthesize now. I filled out the form. It was one form.',
      mood: 'smug',
    },
    { type: 'beat', text: 'The leaf turns orange and falls. Autumn. Budget cuts.' },
    {
      type: 'say',
      speaker: 'hr',
      text: 'Due to seasonal restructuring, Facilities is closing! You’re in IT now!',
      mood: 'happy',
    },
    { type: 'card', title: 'Promoted', subtitle: 'Senior Associate → Manager' },
    { type: 'card', title: 'Act 4 · IT & Networking', subtitle: 'Mycelium Underground' },
  ],
};

export const AFTER_ACT4: Cutscene = {
  id: 'after-act4',
  steps: [
    {
      type: 'beat',
      text: 'The Root Admin retreats into the dark. You are one giant yellow cell, the size of a cookie.',
    },
    {
      type: 'say',
      speaker: 'mito',
      text: 'One cell. The size of a cookie. I’m proud. And concerned.',
    },
    {
      type: 'say',
      speaker: 'hr',
      text: 'Hi! Quick update: you’ve been restructured!',
      mood: 'happy',
    },
    { type: 'say', speaker: 'you', text: '?', mood: 'surprised' },
    {
      type: 'say',
      speaker: 'hr',
      text: 'Downsized! You’re spores now. It’s a remote position!',
      mood: 'happy',
    },
    { type: 'beat', text: 'You burst into a cloud of spores. Something enormous breathes in.' },
    { type: 'card', title: 'Restructured', subtitle: 'Manager → Remote Contractor' },
    { type: 'card', title: 'Act 5 · Security', subtitle: 'The Bloodstream' },
    {
      type: 'beat',
      text: 'A red tunnel, pulsing. A huge white cell blocks the way, arms crossed.',
    },
    { type: 'say', speaker: 'bigmac', text: 'Name’s not on the list, pal.', mood: 'determined' },
  ],
};

export const AFTER_ACT5: Cutscene = {
  id: 'after-act5',
  steps: [
    {
      type: 'say',
      speaker: 'bigmac',
      text: '...Fine. Go. Tell nobody you beat a macrophage.',
      mood: 'sad',
    },
    { type: 'beat', text: 'The host sneezes. You fly out into the open ocean.' },
    { type: 'say', speaker: 'mito', text: 'Bless you. Not you. Him.' },
    {
      type: 'beat',
      text: 'Your scattered spore clones drift toward you and stick. You’re a team now.',
    },
    { type: 'card', title: 'Reassigned', subtitle: 'Remote Contractor → Team Lead' },
    { type: 'card', title: 'Act 6 · Partnerships', subtitle: 'The Coral Reef' },
  ],
};

export const AFTER_ACT6: Cutscene = {
  id: 'after-act6',
  steps: [
    {
      type: 'beat',
      text: 'Gary, again. This time he only reaches your ankle. You have ankles now.',
    },
    { type: 'say', speaker: 'gary', text: 'You’ve gotten... big.', mood: 'surprised' },
    {
      type: 'say',
      speaker: 'gary',
      text: 'Fine. FINE. Take the promotion. I’ll be here. Forever. Literally.',
      mood: 'sad',
    },
    {
      type: 'say',
      speaker: 'mito',
      text: 'That’s the saddest thing I’ve heard, and I live inside you.',
    },
    { type: 'card', title: 'Promoted', subtitle: 'Team Lead → Executive' },
    { type: 'card', title: 'Act 7 · The Corner Office', subtitle: 'The Surface' },
  ],
};

export const ENDING: Cutscene = {
  id: 'ending',
  steps: [
    {
      type: 'beat',
      text: 'You crawl out of the surf onto dry land. The first creature ever to do it. Sunrise.',
    },
    {
      type: 'say',
      speaker: 'hr',
      text: 'Congratulations! The CEO will see you now!',
      mood: 'happy',
    },
    {
      type: 'beat',
      text: 'A door in the sand. Inside: a very large chair. On it, one tiny bacterium.',
    },
    { type: 'say', speaker: 'ceo', text: 'Hi.' },
    { type: 'say', speaker: 'you', text: '?!', mood: 'surprised' },
    {
      type: 'say',
      speaker: 'ceo',
      text: 'Oh, did you think we evolved? No. We never needed to. We’ve run this planet the whole time.',
      mood: 'smug',
    },
    {
      type: 'say',
      speaker: 'ceo',
      text: 'You’re middle management. Welcome aboard.',
      mood: 'happy',
    },
    { type: 'say', speaker: 'mito', text: '...So. Same time tomorrow?' },
    { type: 'card', title: 'Shift Happens' },
  ],
};

export const CREDITS: Cutscene = {
  id: 'credits',
  steps: [
    {
      type: 'card',
      title: 'Shift Happens',
      subtitle: 'Made for GitHub Game Off 2026 · Theme: SHIFT',
    },
    { type: 'card', title: 'Game by', subtitle: 'YOUR NAME HERE' },
    { type: 'card', title: 'Thanks for playing!', subtitle: 'Shift happens.' },
  ],
};
