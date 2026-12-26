import { diffIdentification } from 'specimen-identification-diff';

// Constructed records; changing one character is not evidence that a name is invalid.
const before = {canonical:'Exempla ficta', authorship:'A. Demo', identifiedBy:'B. Sample', dateIdentified:'2001-07'};
const after = {...before, canonical:'Exempla fictaa', identifiedBy:'C. Sample'};
console.log(JSON.stringify(diffIdentification(before, after), null, 2));
