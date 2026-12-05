from robot.discovery import discover,detail_record
def test_discover_real_links_not_generic_or_apply():
    base="https://careers.company.org/jobs"
    markup='<article><h2>Nursery Teacher</h2><a href="/jobs/123">Details</a></article><a href="/jobs/all">All jobs</a><a href="/jobs/123/apply">Apply now</a><a rel="next" href="/jobs?page=2">Next</a>'
    links,nxt=discover(markup,base)
    assert links==[("https://careers.company.org/jobs/123","Nursery Teacher")]
    assert nxt=="https://careers.company.org/jobs?page=2"
def test_detail_identity_must_match_observed_job():
    base="https://careers.company.org/jobs/123"
    assert detail_record('<h1>Company career page</h1><a href="/apply/123">Apply now</a>',base,"Nursery Teacher") is None
    record=detail_record('<h1>Nursery Teacher</h1><a href="/apply/123">Apply now</a>',base,"Nursery Teacher")
    assert record[0]["applyUrl"]=="https://careers.company.org/apply/123"
    assert record[1]["title"]["observed"] is True
