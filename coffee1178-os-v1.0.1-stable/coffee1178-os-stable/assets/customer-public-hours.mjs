// Opening hours supplied by the owner; single public source for UI and server.
export const publicHours={
 cafe:{name:'Cafeteria 1178',slots:[
  {days:'Quarta, quinta e sexta',time:'15h às 20h'},
  {days:'Sábado',time:'8h30 às 18h'},
  {days:'Domingo',time:'8h30 às 13h45'}
 ]},
 house:{name:'Coffee & House',recurrence:'1º sábado de cada mês',time:'16h às 22h30',tagline:'ENTRE O CAFÉ E A NOITE'}
};
export const publicHoursText=()=>`${publicHours.cafe.name}: ${publicHours.cafe.slots.map(s=>`${s.days}, ${s.time}`).join('; ')}. ${publicHours.house.name}: ${publicHours.house.recurrence}, ${publicHours.house.time}.`;
