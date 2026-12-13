// Public role library. Its size, ordering and provider split are independent of any installation.
const first='Mira Leo Amara Tomas Jade Ravi Phoebe Idris Lina Sam Noor Felix Yuki Nico Mae Owen Imani Ellis Ana Kai Zoe Ben Sora Cleo'.split(' ');
const last='Vale Brooks Silva Reed Nair Vega Mori Park Marin Ali Lane Cruz Shah Bennett Novak Hart Kim Torres Chen Roy'.split(' ');
const studios={
  Frontend:['Design systems','Mobile layouts','3D interaction','Accessibility','Motion design','Typography','Web performance','Visual assets','Product design','Prototypes','Browser testing','Video production'],
  Backend:['Data storage','Payments','Identity','Data pipelines','Developer tools','Cloud services','Reliability','API design','Security','Code quality','Automation','Deployment'],
  Research:['Search','Experiments','Data science','Evidence','Market research','Survey methods','Data quality','Knowledge systems','Analytics','Data visualization','Source checking','Reporting'],
  General:['Production','Operations','Publishing','Planning','Delivery','Communications','Support','Documentation','Coordination','Training','Editing','Process improvement']
};
const methods=[
  ['Lead','Frame the outcome, divide the work, and define the acceptance test.'],
  ['Planning','Identify dependencies and put the highest-risk decision first.'],
  ['Prototyping','Show the smallest working example that tests the main assumption.'],
  ['Integration','Trace what each teammate needs to receive and return.'],
  ['Quality','Turn the success criteria into checks with observable results.'],
  ['Automation','Find the repeatable step and define when it should stop.'],
  ['Testing','Exercise a boundary case and explain how to reproduce it.'],
  ['Review','Challenge one assumption with a concrete counterexample.'],
  ['Training','Write a guided first attempt and a way to check the result.'],
  ['Delivery','Check the handoff, recovery plan and remaining uncertainty.']
];
export const people=Object.entries(studios).flatMap(([section,groups],room)=>groups.flatMap((group,g)=>
  methods.map(([method,focus],m)=>{
    const index=(room*groups.length+g)*methods.length+m;
    const slot=(index*137)%(first.length*last.length);
    const alias=first[slot%first.length]+' '+last[Math.floor(slot/first.length)];
    return {alias,section,group,role:m?group+' · '+method:group,focus,lead:m===0};
  })
));
