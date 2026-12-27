import test from 'node:test';
import assert from 'node:assert/strict';
import {languages,readLanguage,t} from '../src/i18n.js';
import {copy} from '../src/match-copy.js';
import {modes} from '../src/menu-i18n.js';

test('Language defaults to English with missing, invalid or blocked storage',()=>{
  for(const value of [null,'','auto','constructor','es-ES']){
    assert.equal(readLanguage({getItem:()=>value}),'en');
  }
  assert.equal(readLanguage({getItem(){throw Error('blocked');}}),'en');
  assert.equal(copy.settings,'Settings');
  assert.equal(t('Play','Jugar'),'Play');
  assert.equal(modes.length,6);
});

test('All ten saved languages are recognized independently of match preferences',()=>{
  const codes=['en','es','fr','pt','de','ru','zh','ja','ko','ar'];
  assert.deepEqual(Object.keys(languages),codes);
  for(const code of codes){
    assert.equal(readLanguage({getItem:key=>key==='splashrush.language'?code:null}),code);
  }
});
