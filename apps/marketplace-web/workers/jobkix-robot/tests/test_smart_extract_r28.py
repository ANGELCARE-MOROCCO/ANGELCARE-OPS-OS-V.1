from robot.smart_extract import enrich
import json
BASE="https://careers.company.org/jobs/123"
def run(markup,initial=None,scope=True):
    data={"title":"Early Years Teacher","url":BASE,**(initial or {})};proofs={}
    enrich(data,proofs,BASE,markup,scope)
    return data,proofs
def test_structured_fields_and_relative_apply():
    job={"@type":"JobPosting","title":"Early Years Teacher","url":BASE,"hiringOrganization":{"name":"Nursery Group"},"jobLocation":{"address":{"addressCountry":"GB","addressLocality":"London"}},"description":"<p>Care for children</p>","qualifications":"<ul><li>Training</li></ul>","employmentType":"FULL_TIME"}
    data,proof=run('<h1>Early Years Teacher</h1><script type="application/ld+json">'+json.dumps(job)+'</script><a href="/apply/123">Apply now</a>')
    assert data["applyUrl"]=="https://careers.company.org/apply/123"
    assert data["country"]=="GB" and data["company"]=="Nursery Group"
    assert data["requirements"]==["Training"] and data["workSchedule"]=="full_time"
    assert proof["applyUrl"]["observed"] and proof["country"]["url"]==BASE
def test_wrong_page_ambiguous_and_secret_links():
    assert "applyUrl" not in run('<h1>Other job</h1><a href="/apply/123">Apply now</a>')[0]
    assert "applyUrl" not in run('<h1>Early Years Teacher</h1><a href="/apply/123">Apply now</a><a href="/apply/456">Apply now</a>')[0]
    assert "applyUrl" not in run('<h1>Early Years Teacher</h1><a href="/apply/123?token=secret">Apply now</a>')[0]
    assert "applyUrl" not in run('<h1>Early Years Teacher</h1><a href="/apply/123">Apply now</a>',scope=False)[0]
def test_explicit_value_and_inline_form():
    markup='<h1>Early Years Teacher</h1><form><input type="email"><button>Postuler</button></form>'
    assert run(markup)[0]["applyUrl"]==BASE
    assert run(markup,{"applyUrl":"https://company.org/apply/explicit"})[0]["applyUrl"]=="https://company.org/apply/explicit"
def test_hidden_generic_links():
    assert "applyUrl" not in run('<h1>Early Years Teacher</h1><footer><a href="/apply/123">Apply now</a></footer><a href="/careers">Apply now</a>')[0]
