import { TestBed } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { environment } from 'src/environments/environment';
import { PolicyValidationService } from './policy-validation.service';

describe('PolicyValidationService', () => {
  let service: PolicyValidationService;
  let http: HttpTestingController;
  const flag = environment.POLICY_TEMPLATES_ENABLED;
  const url = `${environment.BASE_URL}/policyTemplates/validate`;
  const policy = { '@type': 'odrl:Offer', 'odrl:permission': [{ 'odrl:action': 'odrl:use' }] };

  beforeEach(() => {
    TestBed.configureTestingModule({ imports: [HttpClientTestingModule] });
    service = TestBed.inject(PolicyValidationService);
    http = TestBed.inject(HttpTestingController);
    environment.POLICY_TEMPLATES_ENABLED = true;
  });

  afterEach(() => {
    environment.POLICY_TEMPLATES_ENABLED = flag;
    http.verify();
  });

  it('asks nothing when the templates are off', async () => {
    environment.POLICY_TEMPLATES_ENABLED = false;
    expect(await service.validate(policy, '/p')).toEqual({});
    http.expectNone(url);
  });

  it('sends the policy with an assignee and a uid, and the path as the request to try', async () => {
    const verdict = service.validate(policy, '/private/x');
    const request = http.expectOne(url);
    expect(request.request.body.policy['odrl:uid']).toBeTruthy();
    expect(request.request.body.policy['odrl:permission'][0]['odrl:assignee']).toBeTruthy();
    expect(request.request.body.testRequest.path).toBe('/private/x');
    request.flush({ allow: false });
    expect(await verdict).toEqual({});
  });

  it('asks the marketplace\u2019s own PAP when it is local', async () => {
    const verdict = service.validate(policy, '/p', true);
    const request = http.expectOne((r) => r.url === url);
    expect(request.request.params.get('local')).toBe('true');
    request.flush({ allow: false });
    await verdict;
  });

  it('gives the reason of the PAP without the proxy prefix when it refuses the policy', async () => {
    const verdict = service.validate(policy, '/p');
    http.expectOne(url).flush({ error: '[pap_rejected_request] Was not able to map the policy.' }, { status: 400, statusText: 'Bad Request' });
    expect(await verdict).toEqual({ error: 'Was not able to map the policy.' });
  });

  it('gives the message of the PAP when the proxy carries its answer', async () => {
    const verdict = service.validate(policy, '/p');
    const error = '[pap_rejected_request] The PAP rejected the request. - downstream answered with status=400 body={"status":400,"message":"The permission does not contain an action."}';
    http.expectOne(url).flush({ error }, { status: 400, statusText: 'Bad Request' });
    expect(await verdict).toEqual({ error: 'The permission does not contain an action.' });
  });

  it('does not judge the policy when the PAP cannot be asked', async () => {
    const verdict = service.validate(policy, '/p');
    http.expectOne(url).flush({}, { status: 502, statusText: 'Bad Gateway' });
    expect(await verdict).toEqual({});
  });
});
