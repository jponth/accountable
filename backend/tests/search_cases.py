"""Search cases run on SQLite (test_search.py) and on Postgres (test_search_postgres.py), so
both databases are held to the same results (SRCH-06, decision 19)."""


def names(client, q, kind):
    return sorted(r["name"] for r in client.get("/api/search", params={"q": q}).json()[kind])


def part_of_a_name_in_any_case(client, make):
    """SRCH-02, SRCH-06"""
    acme = make.org(name="Acme Logistics")
    make.contact(name="Jane Doe", email="Jane.Doe@AcmeLogistics.com", organization_id=acme)
    make.contact(name="Bob Acmeson")
    make.deal(acme, name="Fleet rollout")
    make.deal(make.org(name="Zeta"), name="Big ACME referral")
    for q in ("ACME", "acme", "cMe", "Acme Log"):
        assert names(client, q, "organizations") == ["Acme Logistics"], q
    for q in ("acme", "OGISTICS.C"):
        # By name, or by email
        expected = ["Bob Acmeson", "Jane Doe"] if q == "acme" else ["Jane Doe"]
        assert names(client, q, "contacts") == expected, q
    # By name, or by its organization's name
    assert names(client, "AcMe", "deals") == ["Big ACME referral", "Fleet rollout"]
    assert names(client, "ROLLOUT", "deals") == ["Fleet rollout"]


def accented_letters_fold_too(client, make):
    """SRCH-06: "zoë" finds "ZOË PARK", and the other way round."""
    make.org(name="ZOË PARK")
    make.contact(name="Zoë Park")
    assert names(client, "zoë", "organizations") == ["ZOË PARK"]
    assert names(client, "ZOË", "contacts") == ["Zoë Park"]
    assert names(client, "Ë PA", "organizations") == ["ZOË PARK"]


def wildcards_are_literal(client, make):
    """SRCH-06"""
    make.org(name="100% Cotton")
    make.org(name="Plain_Goods")
    make.org(name="Plainly")
    assert names(client, "0%", "organizations") == ["100% Cotton"]
    assert names(client, "N_G", "organizations") == ["Plain_Goods"]
    assert names(client, "__", "organizations") == []


def inactive_records_are_left_out(client, make):
    """SRCH-03"""
    hidden = make.org(name="Hidden Acme")
    make.org(name="Shown Acme")
    client.post(f"/api/organizations/{hidden}/deactivate")
    assert names(client, "acme", "organizations") == ["Shown Acme"]


CASES = [
    part_of_a_name_in_any_case,
    accented_letters_fold_too,
    wildcards_are_literal,
    inactive_records_are_left_out,
]
