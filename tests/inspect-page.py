"""Read a generated game document as HTML and check its resource declarations."""
from html.parser import HTMLParser
import json
from pathlib import PurePosixPath
import sys


class GamePage(HTMLParser):
    def __init__(self):
        super().__init__()
        self.policy = None
        self.referrer = None
        self.script = None
        self.script_count = 0

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == 'meta':
            if attributes.get('http-equiv', '').lower() == 'content-security-policy':
                assert self.policy is None, 'duplicate content policy'
                self.policy = attributes['content']
            if attributes.get('name') == 'referrer':
                self.referrer = attributes['content']
        if tag in ('script', 'link', 'img', 'audio', 'source'):
            assert self.policy, 'resource loaded before its content policy'
        assert tag not in ('style', 'base', 'iframe', 'object', 'embed'), tag
        assert not any(key == 'style' or key.startswith('on') for key in attributes), tag
        if tag != 'script':
            return
        if attributes.get('type') == 'application/ld+json':
            assert 'src' not in attributes
            self.script = 'metadata'
        else:
            source = attributes['src']
            path = PurePosixPath(source)
            assert path.parts[0] in ('ui', 'music', 'preview', 'art')
            assert path.suffix == '.js' and '..' not in path.parts and '\\' not in source
            self.script = 'external'
            self.script_count += 1

    def handle_data(self, data):
        if self.script == 'metadata':
            assert json.loads(data)['@type'] == 'VideoGame'
        if self.script == 'external':
            assert not data.strip(), 'unexpected inline script'

    def handle_endtag(self, tag):
        if tag == 'script':
            self.script = None


page = GamePage()
page.feed(sys.stdin.buffer.read().decode('utf-8'))
page.close()
assert page.script is None and page.script_count
print(json.dumps({'policy': page.policy, 'referrer': page.referrer}))
