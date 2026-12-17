import {test} from 'node:test';
import assert from 'node:assert/strict';
import {normalizePhone,validPhone,emptyProfile,cleanProfile,validate} from '../preview-emergencia/src/model.js';
import {registrationFields} from '../preview-emergencia/src/forms.js';
import {profileContent} from '../preview-emergencia/src/ui.js';
import {DemoRepository} from '../preview-emergencia/src/storage.js';
test('preview: Ecuador normalizes all supported formats; invalid mobiles fail',()=>{
 for(const value of ['099 123 4567','+593991234567','593991234567','099-123-4567','00593991234567']) assert.equal(normalizePhone(value),'+593991234567');
 for(const value of ['123','+5931234567','+5930991234567','abc','+593593991234567']) assert.equal(validPhone(normalizePhone(value)),false);
 assert.equal(normalizePhone('2025550146','+1'),'+12025550146');
});
test('preview: blood is never in schema, rendered profile, or serialized storage',()=>{
 const p={...emptyProfile(),firstName:'Persona',lastName:'Prueba',birthDate:'2001-01-01',banner:'00123456',emergencyPhone:'+593991234567',blood:'AB+',temporaryBlood:'O+'};
 assert.deepEqual(validate(p),{});assert(!('blood' in cleanProfile(p)));assert(!('temporaryBlood' in cleanProfile(p)));assert(!/sangu|AB\+|O\+/i.test(profileContent(p)));
 const items=new Map();const storage={getItem:k=>items.get(k)||null,setItem:(k,v)=>items.set(k,v)};const repo=new DemoRepository(storage);repo.save(p);repo.read();assert(!/blood|AB\+|O\+/.test(JSON.stringify([...items])));
});
test('preview: eight unselected groups in form, without persisted field names',()=>{
 const html=registrationFields(emptyProfile());assert.equal([...html.matchAll(/data-blood=/g)].length,8);assert(!html.includes('aria-pressed="true"'));assert(!html.includes('name="blood"'));assert(html.indexOf('name="emergencyPhone"')<html.indexOf('data-blood'));assert(html.includes('type="button"'));
});
