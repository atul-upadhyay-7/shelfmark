const test = require('node:test');
const assert = require('node:assert/strict');
const U = require('../lib/updates.js');
const zip = (target) => ({name:'shelfmark-0.10.0-'+target+'.zip',state:'uploaded',size:42,browser_download_url:U.RELEASES+'/download/v0.10.0/shelfmark-0.10.0-'+target+'.zip'});
const release = {tag_name:'v0.10.0',assets:[zip('chrome'),zip('firefox')]};

test('compares numeric version components, not version strings',()=>{
  assert.equal(U.inspect('0.9.0',release,'chrome').order,1);
  assert.equal(U.inspect('0.10.0',release,'chrome').order,0);
  assert.equal(U.inspect('1.0.0',release,'chrome').order,-1);
});
test('matches the correct uploaded package',()=>{
  assert.equal(U.inspect('0.9.0',release,'firefox').download,zip('firefox').browser_download_url);
  assert.equal(U.inspect('0.9.0',{...release,assets:[zip('chrome')]},'firefox').download,'');
});
test('does not offer draft, prerelease, malformed or off-site packages',()=>{
  assert.throws(()=>U.inspect('0.9.0',{...release,draft:true},'chrome'));
  assert.throws(()=>U.inspect('0.9.0',{...release,prerelease:true},'chrome'));
  assert.throws(()=>U.inspect('0.9.0',{tag_name:'v0.10.0-rc1'},'chrome'));
  assert.equal(U.inspect('0.9.0',{...release,assets:[{...zip('chrome'),browser_download_url:'https://example.com/file.zip'}]},'chrome').download,'');
});
