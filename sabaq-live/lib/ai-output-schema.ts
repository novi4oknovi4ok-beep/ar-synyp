// Model structure is constrained; semantic/source checks still run on the server.
const text=(description='',maxLength=5000)=>({type:'string',description,maxLength});
const object=(properties:Record<string,any>)=>({type:'object',properties,required:Object.keys(properties),additionalProperties:false});
const array=(items:any,minItems=0,maxItems=100)=>({type:'array',items,minItems,maxItems});
export function feedbackOutputSchema(task?:any){
 const score={type:'integer',minimum:0,maximum:100};
 const scores=task?array(score,task.criteria.length,task.criteria.length):array(score,1,20);
 const fields={answer:text('Specific plausible student answer; empty only for fallback.',1200),feedback:text('A distinct, answer-specific comment. Explain this group-specific particular feature. Never reuse any earlier feedback text; no numeric labels.',450),scores};
 const focuses=[
  'Complete, precise explanations. Feedback focuses on the correctly stated condition and relationship.',
  'Complete explanations in everyday language. Feedback focuses on connecting everyday wording to the precise concept.',
  'Complete answers illustrated by a relevant concrete example. Feedback focuses on why that example fits the rule.',
  'Partial answers that correctly cover only the first part of the rubric. Feedback targets the specific omitted part.',
  'Partial answers that cover another rubric part but miss the main condition. Feedback targets that main condition.',
  'Answers naming concepts but leaving their relationship or execution order unclear. Feedback asks for that relationship.',
  'Answers swapping roles or negating the reference relationship. Feedback cautiously explains the specific reversal.',
  'Answers with a task-related misconception or irrelevant explanation. Feedback gives the specific correction or next step.',
  'Very short, ambiguous or imprecise attempted answers. Feedback distinguishes what is present from what needs clarification.',
  'Uncertain-match clarification questions. Never assert the answer is blank, correct or wrong. Ask about a different concrete rubric detail in each variant.'
 ];
 const groups:Record<string,any>={};
 focuses.forEach((description,i)=>{groups['g'+(i+1)]={...array(object({...fields,fallback:{type:'boolean',enum:[i===9]}}),0,10),description:description+' Prepare available varied comments; zero to ten entries are allowed. Try to avoid repetition. No quota is required.'};});
 return object({groups:object(groups)});
}
export function lessonOutputSchema(word=false,tasksOnly=false){
 const criterion=object({label:text('Preserve the rubric wording.',1000),max:{type:'integer',minimum:0,maximum:100},...(word?{sourceExcerpt:text('Exact excerpt from the document.',2000)}:{})});
 const task=object({id:text('Unique task identifier.',40),type:{type:'string',enum:['text','choice','short']},question:text('Original question, never translate.'),reference:text('Original model answer. Required for text questions.'),answer:text('Correct answer, empty when not applicable.'),options:array(text('',1200),0,8),seconds:{type:'integer',minimum:10,maximum:3600},maxScore:{type:'integer',minimum:word?0:1,maximum:100},criteria:array(criterion,0,20),preparedFeedback:{anyOf:[feedbackOutputSchema(),{type:'null'}],description:'For every text question return all available varied feedback examples in this response. For choice or short use null.'},...(word?{sourceOrder:{type:'integer',minimum:1,maximum:100},sourceExcerpt:text('Exact question excerpt from original document.'),answerSource:text('Exact model-answer excerpt from document.'),reviewWarnings:array(text('',500),0,12)}:{})});
 task.properties.group=text('Exact section/group heading from source; empty when absent.',80);task.required.push('group');task.properties.context=text('Exact shared passage or instructions needed to answer this question; empty when absent.',6000);task.required.push('context');
 return object({slides:array(object({title:text('',300),body:text('',10000),code:text('Empty when not applicable.',5000)}),word||tasksOnly?0:1,word||tasksOnly?0:80),tasks:array(task,1,word?100:30),...(word?{wordImportWarnings:array(text('',500),0,30),detectedQuestionCount:{type:'integer',minimum:1,maximum:100}}:{})});
}
