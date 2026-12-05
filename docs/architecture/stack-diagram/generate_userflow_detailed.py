# Detailed user flow: six swimlanes, one column per step. Reuses the helpers from generate_flows.py.
src = open('generate_flows.py').read()
exec(src[:src.index('# ---------- 1.')])

c = lambda i: 110 + 140 * (i - 1)
C, O, P, A, M, F = (110 + 220 * k for k in range(6))  # tile tops per lane
W, H = c(16) + 110, F + 180
m = lambda T: T + 30      # tile mid-height
bot = lambda T: T + 106   # below the node text
top = lambda T: T - 6     # just above the tile

lane = lambda cls, T, icon, label: group(cls, 20, T - 60, W - 40, 210, icon, label)
lanes = [lane('gb', C, 'person', 'Contributor'),
         lane('gb', O, 'person', 'Project owner'),
         lane('gn', P, 'github', 'Platform · GitHub webhooks &amp; worker (deterministic)'),
         lane('ga', A, 'sparkles', 'Pipeline AI · Mastra agents (propose only)'),
         lane('gb', M, 'shieldcheck', 'Platform admins'),
         lane('gb', F, 'handshake', 'Funders · verified institutions')]

N = [node(c(1), C, 'profile', 'Sign in &amp; profile', 'skills · interests'),
     node(c(6), C, 'globe', 'Discover projects', 'public profiles'),
     node(c(9), C, 'search', 'Pick a task', 'matched + why'),
     node(c(10), C, 'pr', 'Claim &amp; ship', 'pr or evidence'),
     node(c(11), C, 'badge', 'Verified record', 'public portfolio'),

     node(c(1), O, 'login', 'Sign in', 'oauth · email link'),
     node(c(2), O, 'folderplus', 'Register project', 'wizard · autosave'),
     node(c(3), O, 'github', 'Connect GitHub', 'install github app'),
     node(c(4), O, 'send', 'Attest &amp; submit', 'draft → submitted'),
     node(c(5), O, 'undo', 'Fix &amp; resubmit', 'changes requested'),
     node(c(6), O, 'dashboard', 'Owner dashboard', 'readiness · reassess'),
     node(c(7), O, 'listchecks', 'Accept tasks', 'proposed → open'),
     node(c(10), O, 'checkcheck', 'Accept work', 'in review → accepted'),
     node(c(14), O, 'filecheck', 'Submit evidence', 'per milestone'),
     node(c(15), O, 'clipboard', 'Confirm answers', 'owner_confirmed'),
     node(c(16), O, 'download', 'Export &amp; submit', 'manual dpga submit'),

     node(c(3), P, 'github', 'GitHub webhooks', 'signed · deduped'),
     node(c(5), P, 'gauge', 'Assessment engine', '9 indicators · rules'),
     node(c(8), P, 'issue', 'Publish issue', 'github issue'),
     node(c(10), P, 'refresh', 'Targeted reassess', 'affected indicators'),

     node(c(4), A, 'shield', 'Eligibility screen', 'compliance agent'),
     node(c(7), A, 'wrench', 'Task roadmap', 'engineering agent'),
     node(c(9), A, 'users', 'Task matching', 'community agent'),
     node(c(12), A, 'coins', 'Milestone drafts', 'funding agent'),
     node(c(14), A, 'scan', 'Evidence review', 'funding agent'),
     node(c(15), A, 'filetext', 'Application draft', 'application agent'),

     node(c(4), M, 'gavel', 'Admission review', 'step-up mfa'),
     node(c(10), M, 'shieldcheck', 'Verify institution', 'admin check'),

     node(c(10), F, 'building', 'Register institution', 'funder org'),
     node(c(11), F, 'handshake', 'Propose funding', 'interest → proposed'),
     node(c(13), F, 'signature', 'Approve agreement', 'funder + owner'),
     node(c(14), F, 'scale', 'Review milestone', 'a human decides')]

h = lambda T, a, b: f'M{c(a)+34} {m(T)} H{c(b)-34}'  # same-lane, tile side to tile side
E = [
    # contributor lane
    edge('n', h(C, 1, 6), 'browse', (c(1) + c(6)) // 2, m(C) - 8),
    edge('n', h(C, 6, 9), 'find work', (c(6) + c(9)) // 2, m(C) - 8),
    edge('n', h(C, 9, 10), 'claim', (c(9) + c(10)) // 2, m(C) - 8),
    edge('n', f'M{c(10)} {bot(C)} V{top(O)}', 'review', c(10) + 10, bot(C) + 26, 'start'),
    # admission path
    edge('e', h(O, 1, 2)), edge('e', h(O, 2, 3)), edge('e', h(O, 3, 4)),
    edge('n', f'M{c(3)} {bot(O)} V{top(P)}', 'install', c(3) + 10, bot(O) + 26, 'start'),
    edge('e', f'M{c(4)} {bot(O)} V{top(A)}', 'outbox job', c(4) - 10, P - 30, 'end'),
    edge('n dash', f'M{c(4)} {bot(A)} V{top(M)}', 'report', c(4) + 10, bot(A) + 26, 'start'),
    edge('e', f'M{c(4)+34} {m(M)} H{c(5)-20} V{bot(P)}', 'approve', c(5) - 10, bot(A) + 26, 'start'),
    edge('n', f'M{c(4)+34} {m(M)-15} H{c(4)+70} V{O-24} H{c(5)} V{top(O)}', 'changes', c(4) + 105, O - 30),
    edge('n', f'M{c(5)-34} {m(O)} H{c(4)+34}'),
    # assessment and reassessment
    edge('n', h(P, 3, 5), 'push', c(3) + 75, m(P) - 8),
    edge('n', f'M{c(5)+34} {m(P)} H{c(6)} V{bot(O)}', 'readiness', c(6) + 10, bot(O) + 26, 'start'),
    edge('n', f'M{c(6)} {top(O)} V{bot(C)}', 'public', c(6) + 10, bot(C) + 26, 'start'),
    edge('n', f'M{c(5)+20} {bot(P)} V{m(A)} H{c(7)-34}', 'gaps', c(6), m(A) - 8),
    # tasks
    edge('n dash', f'M{c(7)} {top(A)} V{bot(O)}', 'proposed', c(7) + 10, bot(O) + 26, 'start'),
    edge('n', h(O, 6, 7)),
    edge('n', f'M{c(7)+34} {m(O)} H{c(8)} V{top(P)}', 'publish', c(7) + 87, m(O) - 8),
    edge('n', f'M{c(8)+34} {m(P)} H{c(9)-15} V{top(A)}', 'opened', c(8) + 72, m(P) - 8),
    edge('n dash', f'M{c(9)+15} {top(A)} V{bot(C)}', 'match', c(9) + 25, bot(C) + 26, 'start'),
    edge('n', f'M{c(10)+34} {m(O)} H{c(11)} V{bot(C)}', 'verified', c(10) + 85, m(O) - 8),
    edge('n', f'M{c(10)} {bot(O)} V{top(P)}', 'accepted', c(10) + 10, bot(O) + 26, 'start'),
    # funding
    edge('n', f'M{c(10)} {top(F)} V{bot(M)}', 'apply', c(10) + 10, bot(M) + 26, 'start'),
    edge('n', f'M{c(10)+34} {m(M)} H{c(11)} V{top(F)}', 'verified', c(10) + 85, m(M) - 8),
    edge('n', f'M{c(11)+34} {m(F)} H{c(12)} V{bot(A)}', 'proposal', c(11) + 85, m(F) - 8),
    edge('n dash', f'M{c(12)+34} {m(A)} H{c(13)} V{top(F)}', 'draft', c(12) + 85, m(A) - 8),
    edge('n', h(F, 13, 14)),
    edge('n', f'M{c(14)} {bot(O)} V{top(A)}', 'evidence', c(14) + 10, bot(O) + 26, 'start'),
    edge('n dash', f'M{c(14)} {bot(A)} V{top(F)}', 'recommend', c(14) + 10, bot(A) + 26, 'start'),
    # application
    edge('n', f'M{c(14)+34} {m(F)} H{c(15)} V{bot(A)}', 'approved', c(14) + 85, m(F) - 8),
    edge('n dash', f'M{c(15)} {top(A)} V{bot(O)}', 'ai drafts', c(15) + 10, bot(O) + 26, 'start'),
    edge('n', h(O, 15, 16)),
]

leg = ('<span><span class="sw"></span>admission path</span>'
       '<span><span class="sw n"></span>hand-off · system event</span>'
       '<span><span class="sw n dash"></span>ai proposal · a human confirms</span>')
rows = [('Project', 'DRAFT → SUBMITTED → SCREENING → UNDER_REVIEW → APPROVED | CHANGES_REQUESTED | REJECTED'),
        ('Task', 'PROPOSED → OPEN → ASSIGNED → IN_PROGRESS → IN_REVIEW → ACCEPTED | CHANGES_REQUESTED | CLOSED'),
        ('Funding', 'INTEREST → PROPOSED → NEGOTIATING → AGREED → ACTIVE → COMPLETED | CANCELLED'),
        ('Milestone', 'PLANNED → IN_PROGRESS → EVIDENCE_SUBMITTED → UNDER_REVIEW → APPROVED | CHANGES_REQUESTED'),
        ('Answer', 'MISSING → AI_DRAFT → OWNER_EDITED → OWNER_CONFIRMED')]
tbl = ('<table class="map"><tr><th>record</th><th>states along this flow</th></tr>'
       + ''.join(f'<tr><td>{a}</td><td>{b}</td></tr>' for a, b in rows) + '</table>')

html = page('Pipeline: user flow (detailed)', 'pipeline / user flow · detailed / 2026-12',
            'Every step from sign-in to a DPG application, by who acts. The assessment engine is deterministic; '
            'AI agents only propose. Owners, admins and funders make every decision.',
            W, H, lanes, E, N, leg, tbl)
html = html.replace('</style>', '.group.gn { border:1.5px solid var(--color-rule-2); background: var(--color-paper-2); }\n</style>', 1)
html = html.replace('<div class="g-label"><img src=', '<div class="g-label"><img class="plate" src=')  # ink-tinted lucide marks vanish on dark tints
html = html.replace('icons: svgl / devicon / Lucide', 'icons: svgl / Lucide')
open('userflow-detailed.draft.html', 'w').write(html)
