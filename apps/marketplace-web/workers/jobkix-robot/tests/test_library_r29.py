from robot.discovery import career_entry, technology, profile_accepts, discover
from robot.smart_extract import apply_link
from lxml import html

def test_observed_career_entry_respects_scope():
    markup='<nav><a href="/careers">Careers</a><a href="https://outside.org/jobs">Jobs</a></nav>'
    assert career_entry(markup,"https://school.org/",["school.org"])=="https://school.org/careers"
    assert career_entry(markup,"https://school.org/",["school.org"],excludes=["/careers"])==""

def test_technology_and_profile_evidence():
    assert technology("<html/>","https://jobs.lever.co/employer")=="lever"
    assert technology("<html/>","https://school.org")=="unknown"
    assert profile_accepts("montessori",{"title":"Montessori Teacher"},"")
    assert not profile_accepts("montessori",{"title":"Accountant"},"")
    assert not profile_accepts("structured",{"title":"Teacher"},"<h1>Teacher</h1>")
    assert profile_accepts("structured",{"title":"Teacher"},'<script type="application/ld+json">{"@type":"JobPosting","title":"Teacher"}</script>')

def test_literal_apply_destination_and_lever_listing():
    tree=html.fromstring('<main><button data-apply-url="/jobs/42/application">Apply now</button></main>')
    assert apply_link(tree,"https://school.org/jobs/42",{})=="https://school.org/jobs/42/application"
    links,_=discover('<main><a href="/employer/12345678-1234-1234-1234-123456789abc">Early Years Teacher</a></main>',"https://jobs.lever.co/employer")
    assert len(links)==1
