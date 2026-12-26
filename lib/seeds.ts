import type {Source} from './model'
const pub=(label:string,id:string):Source=>({label,url:'https://pubmed.ncbi.nlm.nih.gov/'+id+'/'})
const study={label:'ORATORIO-HAND · The Lancet · Tables 1–3',url:'https://doi.org/10.1016/S0140-6736(26)00617-3'}
const scan={label:'ORATORIO-HAND protocol · §4.5.10',url:'https://cdn.clinicaltrials.gov/large-docs/05/NCT04035005/Prot_000.pdf#page=64'}
const older={label:'Original ORATORIO · NICE submission · Tables 13–15',url:'https://www.nice.org.uk/guidance/ta585/evidence/appraisal-consultation-committee-papers-pdf-6786071101#page=120'}
const cadth={label:'CADTH review · Table 29',url:'https://www.ncbi.nlm.nih.gov/books/NBK533355/'}
const cortex={label:'Beck et al. · Brain · Table 4',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC11137753/'}
const motor={label:'Madsen et al. · Brain · 7 T MRI',url:'https://pmc.ncbi.nlm.nih.gov/articles/PMC9586550/'}
const peg=pub('Nine-Hole Peg Test · Comparing definitions','42763308')
const repair=pub('ReBUILD · Crossover trial','29029896')
const safety=pub('TRAP-MS · Safety findings','40371642')
const progression=pub('Spinal cord atrophy and paramagnetic rims','38165377')
const rim=pub('Rim visibility and tissue integrity','42766812')
const follow=pub('Rim evolution and clinical progression','39447104')
const single=pub('Ayrignac et al. · Six-year follow-up','39053395')
const repeat=pub('Serum GFAP dynamics · Swiss MS and EPIC cohorts','42545715')
type Seed={id:string,effort?:'quick'|'deep',parent:string|null,title:string,topic:string,kind:string,basis:string,body:string,limitation:string,question:string,sources:Source[]}
export const seeds:Seed[]=[
{id:'two-scans',parent:null,topic:'MRI & imaging',kind:'Analysis',basis:'Published research',
title:'What a second MRI reveals about progressive MS',
body:'In the ORATORIO-HAND trial, comparing two scans identified 134 people with new or enlarging T2 lesions despite no contrast enhancement at baseline. Could this group help explain differences in treatment response?\n\nThe trial studied ocrelizumab against placebo in primary progressive MS. Its broad definition of MRI activity captured 368 people. Only 234 of them had contrast enhancement at baseline. Subtracting these totals gives the 134 people who would be missed by looking at enhancement alone.\n\nThis calculation describes how a change in the definition changes group membership. The next step is to check what happened to those additional people during follow-up.',
limitation:'The subtraction assumes that all participants with enhancement are included in the broader group. The authors did not separately report treatment response for the 134 people in the main tables.',
question:'Among participants without enhancement, did disability progression differ by treatment more when T2 lesions had changed?',sources:[study,scan]},
{id:'hand-map',parent:null,topic:'Hand function',kind:'Hypothesis',basis:'Proposed test',
title:'Can brain lesions predict which hand slows first?',
body:'Two studies suggest a testable link between the location of cortical damage and later changes in hand dexterity. A fair test would name the hand at risk before looking at follow-up scores.\n\nOne longitudinal study linked higher starting cortical lesion volume with subsequent slowing on a peg test. Another study found an association between damage in a sensorimotor region and function of the opposite hand at the same visit.\n\nA possible test would map lesion burden on each side, specify the predicted hand, then compare the changes in the two hands within each person. Baseline speed, handedness, motor pathways and spinal cord damage could all affect the result.',
limitation:'Neither paper establishes a forecast for the individual hand. The longitudinal analysis selected the hand that worsened more after observing the outcome.',
question:'Does lesion location improve prediction beyond baseline dexterity and hand dominance in a separate cohort?',sources:[cortex,motor]},
{id:'optic-signal',parent:null,topic:'Myelin repair',kind:'Study summary',basis:'Published research',
title:'What a faster visual signal can tell us about myelin repair',
body:'An early visual pathway study and a later safety finding show why a laboratory signal needs to be checked against disability outcomes.\n\nIn the 50-person ReBUILD crossover trial, clemastine shortened the delay of an electrical response in the visual pathway by about 1.7 milliseconds per eye. Fatigue was reported. In a separate study of progressive disease the clemastine arm was stopped after participants reached safety thresholds. The two results concern different populations and outcomes.',
limitation:'An electrical measure alone cannot establish lasting functional recovery or safety. These findings do not support self-treatment.',
question:'Which study measures show whether a change in nerve conduction translates to sustained everyday function?',sources:[repair,safety]},
{id:'gfap',parent:null,topic:'Biomarkers',kind:'Analysis',basis:'Published research',
title:'Do changes in a blood marker tell us more than one test?',
body:'Two MS cohorts linked levels of glial fibrillary acidic protein (GFAP), a protein found in astrocytes, to later progression. A separate six-year study found limited predictive value from a single baseline measurement.\n\nA marker can be associated with risk across groups and still give a poor forecast for one person. A useful next comparison would test the same clinical model with and without a second blood draw in a new cohort.',
limitation:'The studies used different populations, time periods and analyses. Comparing them indirectly cannot show how much a second measurement adds.',
question:'Would a second GFAP measurement improve the accuracy of predictions in a different clinic?',sources:[repeat,single]},
{id:'rim-fading',parent:null,topic:'MRI & imaging',kind:'Study summary',basis:'Published research',
title:'Does a fading rim on MRI mean a lesion is healing?',
body:'Some MS lesions show a ring on iron-sensitive scans. Longitudinal research linked a higher rate of disappearing rims to better clinical outcomes. Another study in progressive MS found that fainter rims can also accompany older, more damaged tissue.\n\nThe first study looked at changes across people over time. The second compared tissue features within lesions. Both could be true if fading has more than one cause.',
limitation:'A rim that is less visible is an ambiguous signal. Its appearance alone does not establish a treatment response or repair.',
question:'When a rim fades, which additional tissue measures distinguish recovery from continued injury?',sources:[follow,rim]},
{id:'spinal-cord',parent:null,topic:'Progression',kind:'Study summary',basis:'Published research',
title:'Adding the spinal cord to the picture of progression',
body:'A study of 445 people with MS linked disability worsening outside relapses to both spinal cord shrinkage and a higher burden of brain lesions with iron-sensitive rims.\n\nThis suggests a practical prediction question. A model using routine clinical data and brain imaging could be compared with the same model after including the rate of change in cervical cord size.',
limitation:'This was an observational association. A separate study needs to establish whether predictions improve and how reproducible the measurements are.',
question:'Does adding cervical cord measurements improve predictions across MRI scanners and hospitals?',sources:[progression]},
{id:'added-group',parent:'two-scans',topic:'MRI & imaging',kind:'Extends',basis:'Same dataset',
title:'Reconstructing outcomes for the 134 participants',
body:'The trial tables imply 62 people on ocrelizumab and 72 on placebo had T2 change without baseline enhancement. We estimated the difference in the proportion who worsened on the disability scale (EDSS), confirmed for 12 weeks.\n\nUsing whole-percent rounding and complementary groups, the estimated counts were 8 of 62 versus 28 or 29 of 72. That makes the placebo-minus-treatment gap about 26–27 percentage points. For those with neither MRI feature the gap was about two points.\n\nWe chose EDSS alone for a comparison with the earlier ORATORIO trial. The main ORATORIO-HAND outcome also included a test of hand function.',
limitation:'The counts are inferred from rounded percentages. The comparison was chosen after seeing results and ignores event timing and censoring. Neither the size of the difference nor a treatment rule has been established.',
question:'Does an earlier randomized trial show a similarly large difference using the same disability measure?',sources:[study]},
{id:'earlier-trial',parent:'added-group',topic:'MRI & imaging',kind:'Challenges',basis:'Partial comparison',
title:'An earlier trial weakens the MRI signal',
body:'The original ORATORIO trial offers an imperfect check. Combining two public reviews suggests 100 additional participants under its broader MRI rule. The gap between placebo and ocrelizumab was 7.0 percentage points in this group and 3.5 in the rest of those outside the baseline-enhancing group.\n\nThe difference between gaps was 3.4 points, with an approximate 95% interval from −17.9 to +24.8 points. This is smaller than the 23.9–25.6 points reconstructed for ORATORIO-HAND. The comparison between trials remains imprecise.\n\nThe earlier trial counted some people with enhancement at screening or a higher category of T2 lesion count. That differs from testing for new or enlarging lesions directly.',
limitation:'This comparison offers a partial check because the definitions differ and pretreatment scans were incomplete. Subtraction assumes matching endpoints and nested groups. The intervals ignore subgroup selection and censoring.',
question:'Can the trial teams verify the exact counts and test the treatment difference at comparable scan intervals?',sources:[older,cadth,study]},
{id:'scan-timing',parent:'two-scans',topic:'MRI & imaging',kind:'Extends',basis:'Proposed test',
title:'Scan timing could change who qualifies as MRI-active',
body:'The ORATORIO-HAND protocol allowed two study scans 6–24 weeks apart or a comparison with a historical scan from the preceding year. A longer observation window can reveal more opportunities for change.\n\nCompare groups at similar intervals, then repeat the analysis using study scans only. Use time to confirmed worsening and keep people with unavailable prior imaging separate from people whose scans show no change.',
limitation:'The public summary tables do not show each participant’s scan interval. We cannot tell whether timing explains any part of the observed result.',
question:'How much does the estimated treatment interaction change after matching the time between scans?',sources:[scan,study]},
{id:'which-hand',effort:'quick',parent:'hand-map',topic:'Hand function',kind:'Extends',basis:'Published research',
title:'How the choice of hand changes the outcome',
body:'A study in 131 people with advanced progressive MS compared several ways to score a peg test. Counting a change in either hand identified more worsening, but it also detected improvements.\n\nFor a prediction study, record both hands at each visit. Choose the predicted side using the starting scans alone and evaluate it against the opposite hand. Separately report improvements, incomplete tests and whether changes persist.',
limitation:'The study examined how outcomes are defined. It did not test a brain scan model or establish that any particular hand will decline first.',
question:'Are there longitudinal datasets with lesion locations, handedness and separate left and right peg times?',sources:[peg,cortex]},
{id:'safety-check',parent:'optic-signal',topic:'Myelin repair',kind:'Challenges',basis:'Partial comparison',
title:'A safety finding changes the interpretation of a repair study',
body:'The TRAP-MS investigators stopped the clemastine arm when three of nine participants met individual safety stopping rules. They reported faster disability accumulation relative to other study arms.\n\nThis result limits how far a visual response in ReBUILD can be generalized. Future studies need to monitor meaningful function and harm alongside biological measures.',
limitation:'The sample was small, the comparison was nonrandomized and the populations differed from ReBUILD. This evidence cannot estimate individual risk.',
question:'How should a repair trial define sustained benefit and detect worsening early across different stages of MS?',sources:[safety,repair]},
{id:'rim-check',effort:'quick',parent:'rim-fading',topic:'MRI & imaging',kind:'Extends',basis:'Proposed test',
title:'Pair rim visibility with an independent measure of tissue health',
body:'One possible test is to follow the same lesion across visits, comparing rim appearance with quantitative tissue readings. Record lesion age, scanner and scan quality before comparing fading and persistent rims.\n\nThe most informative examples may be the discordant ones, such as a less visible rim alongside worsening tissue measurements.',
limitation:'This is a proposal. A change in one MRI measure can reflect acquisition differences or lesion age, and lesion-level changes may not predict a person’s disability.',
question:'Which studies report repeated rim and tissue measurements for the same individual lesions?',sources:[rim,follow]}]
