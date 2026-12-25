import {test} from 'node:test';
import assert from 'node:assert/strict';
import {SOCIAL_PROVIDERS,createSocialProvider,socialProviderEnabled,socialAuthErrorMessage} from '../src/features/auth/socialProviders.ts';

test('GitHub and Microsoft use Firebase OAuth providers and least-privilege scopes',()=>{
  assert.deepEqual(SOCIAL_PROVIDERS.map(p=>p.firebaseId),['github.com','microsoft.com']);
  const github=createSocialProvider('github');
  assert.equal(github.providerId,'github.com');
  assert.ok(github.getScopes().includes('user:email'));
  assert.ok(!github.getScopes().some(s=>s.includes('repo')));
  const microsoft=createSocialProvider('microsoft');
  assert.equal(microsoft.providerId,'microsoft.com');
  assert.deepEqual(microsoft.getCustomParameters(),{prompt:'select_account',tenant:'common'});
  assert.throws(()=>createSocialProvider('unsupported'),/Unsupported/);
});
test('provider rollout is off by default and independently enabled only by true',()=>{
  assert.equal(socialProviderEnabled('github',{}),false);
  assert.equal(socialProviderEnabled('microsoft',{}),false);
  assert.equal(socialProviderEnabled('github',{VITE_AUTH_GITHUB_ENABLED:'true'}),true);
  assert.equal(socialProviderEnabled('microsoft',{VITE_AUTH_GITHUB_ENABLED:'true'}),false);
  assert.equal(socialProviderEnabled('microsoft',{VITE_AUTH_MICROSOFT_ENABLED:'true'}),true);
  assert.equal(socialProviderEnabled('github',{VITE_AUTH_GITHUB_ENABLED:'false'}),false);
});
test('account collision directs the user back to the original sign-in method and linking',()=>{
  assert.match(socialAuthErrorMessage({code:'auth/account-exists-with-different-credential'}),/original method.*Profile/);
  assert.match(socialAuthErrorMessage({code:'auth/credential-already-in-use'}),/not merged/);
  assert.match(socialAuthErrorMessage({code:'auth/provider-already-linked'}),/already linked/);
});
test('OAuth errors avoid leaking credentials and provide actionable messages',()=>{
  assert.match(socialAuthErrorMessage({code:'auth/operation-not-allowed'}),/not configured/);
  assert.match(socialAuthErrorMessage({code:'auth/popup-blocked'}),/Allow popups/);
  assert.match(socialAuthErrorMessage({code:'preptrack/verification-required'}),/Verify/);
  assert.doesNotMatch(socialAuthErrorMessage({message:'sensitive access token'}),/sensitive|access token/);
});
