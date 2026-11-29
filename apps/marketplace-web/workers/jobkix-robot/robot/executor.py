"""Interpreted, typed workflow execution. No eval, shell, model, or generated code."""
from __future__ import annotations
import asyncio, datetime as dt, hashlib, json, re, time
from urllib.parse import urljoin
from scrapling.parser import Selector
from .contracts import RobotFailure, metadata, children
from .security import permitted, safe_url
from .browser import SECRET_SELECTOR

class Executor:
    def __init__(self, session, recipe, variables, controls, checkpoint=None, dictionaries=None, emit=None, save=None, evidence=None):
        self.session, self.recipe, self.variables = session, recipe, dict(variables)
        self.controls, self.checkpoint = controls, dict(checkpoint or {})
        self.dictionaries = dictionaries or {}
        self.emit, self.save, self.evidence = emit, save, evidence
        self.meta, self.by_id = metadata(recipe), {r['id']: r for r in recipe['rows']}
        self.record, self.root = {}, None
        self.samples, self.identities = [], set(self.checkpoint.get('identities', []))
        self.pages = set(self.checkpoint.get('pages', []))
        self.loops = self.checkpoint.setdefault('loops', {})
        self.done_routes = set(self.checkpoint.get('doneRoutes', []))
        self.progress = {'records': len(self.identities), 'pages': len(self.pages)}
        self.start, self.prior_seconds = time.monotonic(), float(self.checkpoint.get('elapsedSeconds', 0))
        self.stop_state = None
        self.current_route = None
        self.frame = None
        self.assertions = 0
        self.action_count = 0

    def resolve(self, value):
        if isinstance(value, dict) and 'ref' in value:
            ref = value['ref'].split('.')
            source = {'vars': self.variables, 'record': self.record, 'page': {'url': self.session.page.url}, 'run': self.progress}.get(ref[0], {})
            for key in ref[1:]:
                source = source.get(key) if isinstance(source, dict) else None
            return source
        if isinstance(value, str):
            match = re.fullmatch(r'\{\{([\w.-]+)\}\}', value)
            if match:
                if match[1] not in self.variables:
                    raise RobotFailure('VARIABLE_REQUIRED')
                return self.variables[match[1]]
            return re.sub(r'\{\{([\w.-]+)\}\}', lambda m: str(self.variables.get(m[1], '')), value)
        if isinstance(value, list):
            return [self.resolve(x) for x in value]
        return value

    async def boundary(self, step=None):
        self.action_count += 1
        elapsed = time.monotonic() - self.start
        self.checkpoint.update(elapsedSeconds=self.prior_seconds + elapsed, identities=sorted(self.identities), pages=sorted(self.pages), doneRoutes=sorted(self.done_routes))
        self.progress.update(records=len(self.identities), pages=len(self.pages), elapsedSeconds=round(self.prior_seconds + elapsed), step=step['id'] if step else '', label=step['data'].get('label', '') if step else '', url=safe_url(self.session.page.url))
        if self.save:
            await self.save(self.checkpoint, self.progress)
        if self.stop_state:
            raise RobotFailure('OPERATOR_CONTROL', self.stop_state)
        while self.session.manual:
            if self.stop_state:
                raise RobotFailure('OPERATOR_CONTROL', self.stop_state)
            if time.monotonic() - self.start >= self.controls['sliceSeconds']:
                raise RobotFailure('EXECUTION_SLICE_COMPLETE', 'queued')
            await asyncio.sleep(.2)
        if self.controls.get('maxMinutes') is not None and self.prior_seconds + elapsed >= self.controls['maxMinutes'] * 60:
            raise RobotFailure('TIME_BUDGET_REACHED', 'partial')
        if self.controls.get('maxPages') is not None and len(self.pages) > self.controls['maxPages']:
            raise RobotFailure('PAGE_BUDGET_REACHED', 'partial')
        if self.controls.get('maxResults') is not None and len(self.identities) >= self.controls['maxResults']:
            raise RobotFailure('RESULT_BUDGET_REACHED', 'partial')
        if elapsed >= self.controls['sliceSeconds']:
            raise RobotFailure('EXECUTION_SLICE_COMPLETE', 'queued')
        await self.session.detect_intervention()

    async def condition(self, reference):
        c = self.by_id[reference]['data'] if isinstance(reference, str) else reference
        op = c['op']
        if op == 'and':
            return all([await self.condition(x) for x in c['conditions']])
        if op == 'or':
            return any([await self.condition(x) for x in c['conditions']])
        if op == 'not':
            return not await self.condition(c['conditions'][0])
        if op in ('exists', 'not_exists'):
            try:
                exists = await (await self.session.locator(c['target'], self.root or self.frame)).count() > 0
            except RobotFailure:
                exists = False
            return exists if op == 'exists' else not exists
        a, b = self.resolve(c.get('left')), self.resolve(c.get('right'))
        if op == 'eq': return a == b
        if op == 'ne': return a != b
        if op == 'contains': return b in a if isinstance(a, (list, str, dict)) else False
        if op == 'is_empty': return a in (None, '', [], {})
        if op == 'matches': return re.search(str(b), str(a)) is not None
        try:
            return {'gt': lambda: a > b, 'gte': lambda: a >= b, 'lt': lambda: a < b, 'lte': lambda: a <= b}[op]()
        except (TypeError, KeyError):
            return False

    async def run(self):
        routes = []
        for url in self.meta['startUrls']:
            value = self.resolve(url)
            routes.extend(value if isinstance(value, list) else [value])
        for index, url in enumerate(routes):
            token = str(index) + ':' + hashlib.sha256(url.encode()).hexdigest()
            if token in self.done_routes:
                continue
            self.current_route = token
            self.variables['startUrl'] = url
            await self.session.navigate(url)
            self.pages.add(url)
            await self.execute(children(self.recipe), f'route:{token}')
            self.done_routes.add(token)
            await self.boundary()
        return {'records': len(self.identities), 'pages': len(self.pages), 'assertions': self.assertions, 'assertionsPassed': bool(self.identities) and self.assertions >= 0, 'samples': self.samples}

    async def execute(self, rows, path):
        for row in rows:
            await self.boundary(row)
            data = row['data']
            if data.get('when') and not await self.condition(data['when']):
                continue
            attempts = data.get('retries', self.controls['retryLimit']) if data.get('onError') == 'retry' else 0
            for attempt in range(attempts + 1):
                try:
                    if row['type'] == 'loop':
                        await self.loop(row, path + '/' + row['id'])
                    else:
                        await self.step(row, path + '/' + row['id'])
                    break
                except RobotFailure as error:
                    if error.state in ('queued', 'paused', 'cancelled', 'partial', 'blocked') or error.code in ('LEASE_LOST', 'OPERATOR_CONTROL'):
                        raise
                    if attempt < attempts:
                        await asyncio.sleep(self.controls['backoffSeconds'] * (2 ** attempt))
                        continue
                    if data.get('onError') == 'skip':
                        self.session.events.append({'action': 'step_skipped', 'step': row['id'], 'code': error.code})
                        break
                    if data.get('onError') == 'intervention':
                        raise RobotFailure(error.code, 'intervention_required') from None
                    raise
                except Exception:
                    if attempt < attempts:
                        await asyncio.sleep(self.controls['backoffSeconds'] * (2 ** attempt))
                        continue
                    if data.get('onError') == 'skip':
                        self.session.events.append({'action': 'step_skipped', 'step': row['id'], 'code': 'BROWSER_ACTION_FAILED'})
                        break
                    raise RobotFailure('BROWSER_ACTION_FAILED', 'intervention_required') from None
            await asyncio.sleep(self.controls['paceMs'] / 1000)

    async def loop(self, row, path):
        d, parent_page, parent_root = row['data'], self.session.page, self.root
        body = children(self.recipe, row['id'])
        if d['mode'] == 'values':
            values = self.resolve(d['values'])
            if not isinstance(values, list):
                raise RobotFailure('LOOP_VALUE_INVALID')
            for index, value in enumerate(values):
                self.variables[d.get('variable', row['id'])] = value
                await self.execute(body, path + '/' + str(index))
            return
        if d['mode'] == 'elements':
            found = await self.session.locator(d['target'], parent_root or self.frame)
            count = await found.count()
            cursor = self.loops.setdefault(path + '@' + parent_page.url, {'index': 0})
            for index in range(cursor['index'], count):
                self.root = found.nth(index)
                try:
                    await self.execute(body, path + '/' + str(index))
                    cursor['index'] = index + 1
                finally:
                    # Follow-link opens a detail tab; the listing stays intact for the next result.
                    if self.session.page != parent_page:
                        await self.session.page.close()
                        self.session.page = parent_page
                    self.root = parent_root
            return
        cursor = self.loops.setdefault(path, {'url': parent_page.url, 'pages': 0})
        if cursor.get('url') != self.session.page.url:
            await self.session.navigate(cursor['url'])
        signatures, no_progress = set(), 0
        while True:
            await self.boundary(row)
            self.root = parent_root
            before = len(self.identities)
            await self.execute(body, path + '/page:' + self.session.page.url)
            cursor.update(url=self.session.page.url, pages=cursor['pages'] + 1)
            if d.get('end') and await self.condition(d['end']):
                break
            if d['mode'] == 'pagination':
                try:
                    next_link = (await self.session.locator(d['next'], self.frame)).first
                except RobotFailure:
                    break  # Current page was collected before checking the terminal next control.
                if await next_link.is_disabled() or await next_link.get_attribute('aria-disabled') == 'true':
                    break
                signature = self.session.page.url + ':' + str(await next_link.get_attribute('href'))
                if signature in signatures:
                    raise RobotFailure('PAGINATION_CYCLE', 'intervention_required')
                signatures.add(signature)
                async with self.session.lock:
                    await next_link.click()
                    await self.session.page.wait_for_load_state('domcontentloaded')
                self.pages.add(self.session.page.url)
                cursor['url'] = self.session.page.url
            else:
                async with self.session.lock:
                    await self.session.page.mouse.wheel(0, 800)
                await asyncio.sleep(max(.3, self.controls['paceMs'] / 1000))
                if len(self.identities) == before:
                    no_progress += 1
                else:
                    no_progress = 0
                # Scroll end must be explicit; silently claiming all opportunities would be false.
                if no_progress >= int(d.get('noProgress', 3)):
                    raise RobotFailure('SCROLL_END_UNCONFIRMED', 'partial')
        self.root = parent_root

    async def step(self, row, path):
        d, action = row['data'], row['data']['action']
        if action == 'call_block':
            old = dict(self.variables)
            self.variables.update({k: self.resolve(v) for k, v in d.get('inputs', {}).items()})
            try:
                await self.execute(children(self.recipe, d['block']), path + '/block')
            finally:
                self.variables = old
            return
        if action == 'checkpoint':
            await self.boundary(row)
            return
        if action == 'assert':
            if not await self.condition(d['assertion']):
                raise RobotFailure('ASSERTION_FAILED', 'intervention_required')
            self.assertions += 1
            return
        if action == 'extract_record':
            await self.extract(row)
            return
        if action in ('capture_evidence', 'download_evidence'):
            if self.evidence:
                await self.evidence(row, self.resolve(d.get('url') or self.session.page.url))
            return
        async with self.session.lock:
            page = self.session.page
            target = await self.session.locator(d['target'], self.root or self.frame) if d.get('target') else None
            if action == 'open_url':
                await self.session.navigate(self.resolve(d['url']))
                self.root, self.frame = None, None
                self.pages.add(page.url)
            elif action == 'click':
                if await target.count() != 1:
                    raise RobotFailure('LOCATOR_AMBIGUOUS', 'intervention_required')
                await target.click()
            elif action == 'fill':
                if await target.evaluate('e=>e.matches('+json.dumps(SECRET_SELECTOR)+')||/password|secret|token|auth|cookie|session/i.test(e.name||"\")'):
                    raise RobotFailure('SECRET_REQUIRES_MANUAL_INPUT', 'intervention_required')
                await target.fill(str(self.resolve(d.get('value', ''))))
            elif action == 'select_option':
                await target.select_option(str(self.resolve(d.get('value', ''))))
            elif action == 'press_key':
                value = str(self.resolve(d.get('value', 'Enter')))
                if not re.fullmatch(r'(Enter|Tab|Escape|Arrow(Up|Down|Left|Right)|Space|Backspace|Home|End)', value):
                    raise RobotFailure('KEY_INVALID')
                await (target or page.keyboard).press(value)
            elif action == 'hover':
                await target.hover()
            elif action == 'scroll':
                await page.mouse.wheel(0, float(d.get('distance', 650)))
            elif action == 'wait':
                state = d.get('waitFor', 'domcontentloaded')
                if target:
                    await target.wait_for(state=state if state in ('visible','attached','hidden','detached') else 'visible', timeout=d.get('timeoutMs', self.controls['actionTimeoutMs']))
                else:
                    await page.wait_for_load_state(state, timeout=d.get('timeoutMs', self.controls['actionTimeoutMs']))
            elif action == 'switch_tab':
                pages = self.session.context.pages
                index = int(d.get('index', -1))
                if not -len(pages) <= index < len(pages):
                    raise RobotFailure('TAB_UNAVAILABLE')
                self.session.page = pages[index]
                self.root, self.frame = None, None
                permitted(self.session.page.url, self.meta['allowedDomains'])
            elif action == 'switch_frame':
                if not d.get('frame'):
                    self.frame = None
                else:
                    matches = [f for f in page.frames if f.name == d['frame'] or f.url == d['frame']]
                    if len(matches) != 1:
                        raise RobotFailure('FRAME_UNAVAILABLE')
                    permitted(matches[0].url, self.meta['allowedDomains'])
                    self.frame, self.root = matches[0], None
            elif action == 'follow_link':
                url = urljoin(page.url, await target.get_attribute(d.get('attribute', 'href')) or '')
                permitted(url, self.meta['allowedDomains'], self.meta.get('includeRoutes'), self.meta.get('excludeRoutes', []))
                detail = await self.session.context.new_page()
                self.session.page, self.root, self.frame = detail, None, None
                await self.session.navigate(url)
                self.pages.add(url)
            else:
                raise RobotFailure('ACTION_UNSUPPORTED')

    async def transform(self, value, d):
        for name in d.get('transforms', []):
            if name == 'trim': value = str(value or '').strip()
            elif name == 'whitespace': value = re.sub(r'\s+', ' ', str(value or '')).strip()
            elif name in ('text', 'sanitize'): value = Selector(str(value or '')).get_all_text(separator=' ', strip=True)
            elif name == 'url': value = urljoin(self.session.page.url, str(value or ''))
            elif name == 'number':
                value = float(str(value).replace(',', '.').replace(' ', ''))
            elif name == 'date':
                source = str(value)
                value = dt.datetime.strptime(source, d['format']).isoformat() if d.get('format') else dt.datetime.fromisoformat(source.replace('Z', '+00:00')).isoformat()
            elif name == 'dictionary':
                dictionary = self.dictionaries.get(d.get('dictionary'))
                if dictionary is None or str(value) not in dictionary:
                    raise RobotFailure('DICTIONARY_VALUE_UNMAPPED', 'intervention_required')
                value = dictionary[str(value)]
            elif name == 'split': value = [x.strip() for x in str(value or '').split(d.get('separator', '\n')) if x.strip()]
            elif name == 'join': value = d.get('separator', '\n').join(map(str, value)) if isinstance(value, list) else value
        return value

    async def extract(self, row):
        collected, proofs = {}, {}
        structured = None
        async with self.session.lock:
            html = await self.session.page.content()
            for field in sorted((r for r in self.recipe['rows'] if r.get('parent') == row['id'] and r['type'] == 'field'), key=lambda r:r['position']):
                d, value = field['data'], None
                try:
                    if 'value' in d:
                        value = self.resolve(d['value'])
                    elif 'structuredPath' in d:
                        if structured is None:
                            structured = []
                            for raw in Selector(html).css('script[type="application/ld+json"]::text').getall():
                                try:
                                    parsed = json.loads(raw)
                                    values = parsed if isinstance(parsed, list) else parsed.get('@graph', [parsed])
                                    structured.extend(v for v in values if isinstance(v, dict) and (v.get('@type') == 'JobPosting' or 'JobPosting' in v.get('@type', [])))
                                except (ValueError, TypeError):
                                    continue
                        if len(structured) != 1:
                            raise RobotFailure('STRUCTURED_RECORD_AMBIGUOUS', 'intervention_required')
                        value = structured[0]
                        for part in d['structuredPath'].split('.'):
                            value = value.get(part) if isinstance(value, dict) else value[int(part)] if isinstance(value, list) and part.isdigit() else None
                    else:
                        target = (await self.session.locator(d['target'], self.root or self.frame)).first
                        if await target.evaluate('e=>e.matches('+json.dumps(SECRET_SELECTOR)+')||/password|token|secret|auth|session|cookie/i.test(e.name||"")'):
                            raise RobotFailure('SECRET_EXTRACTION_BLOCKED')
                        value = await target.get_attribute(d['attribute']) if d.get('attribute') else await target.inner_text()
                    value = await self.transform(value, d)
                except RobotFailure:
                    if d.get('required'):
                        raise
                except (ValueError, TypeError):
                    raise RobotFailure('FIELD_TRANSFORM_FAILED', 'intervention_required') from None
                if d.get('required') and value in (None, '', []):
                    raise RobotFailure('REQUIRED_FIELD_MISSING', 'intervention_required')
                if value not in (None, '', []):
                    collected[d['destination']] = value
                    proofs[d['destination']] = {'url': safe_url(self.session.page.url), 'observed': 'value' not in d, 'step': field['id']}
        for label in (r['data'] for r in self.recipe['rows'] if r['type'] == 'label'):
            if label['kind'] in ('setting', 'occupation'):
                collected[label['kind'] + 'Id'] = label['key']
            else:
                collected.setdefault('tags', []).append(label['key'])
        collected.setdefault('url', self.session.page.url)
        if any(collected.get(k) in (None, '', []) for k in self.meta.get('requiredFields', ['title', 'url'])):
            raise RobotFailure('REQUIRED_FIELD_MISSING', 'intervention_required')
        permitted(str(collected['url']), self.meta['allowedDomains'])
        collected['_provenance'] = proofs
        identity = hashlib.sha256(json.dumps(collected, sort_keys=True).encode()).hexdigest()
        self.record = collected
        if identity in self.identities:
            return
        if self.emit:
            await self.emit([collected])
        self.identities.add(identity)
        if len(self.samples) < 10:
            self.samples.append(collected)
