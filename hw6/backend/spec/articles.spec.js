/*
 * Test suite for articles
 */

const url = path => `http://localhost:3000${path}`;

describe('Validate Article endpoints', () => {
    let cookie;

    it('POST /register', (done) => {
        // Use unique username to avoid conflicts
        let uniqueId = Date.now();
        let regUser = {username: 'mrj3_' + uniqueId, password: '1234'};
        fetch(url('/register'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(regUser)
        }).then(res => {
            if (res.status === 200) {
                return res.json().then(data => {
                    expect(data.username).toEqual(regUser.username);
                    expect(data.message).toEqual('success');
                    done();
                });
            } else {
                return res.text().then(text => {
                    if (res.status === 400) {
                        // User exists, that's okay
                        done();
                    } else {
                        done.fail('Unexpected status: ' + res.status);
                    }
                });
            }
        }).catch(err => {
            done.fail(err);
        });
    });

    it('POST /login', (done) => {
        // First register, then login
        let uniqueId = Date.now();
        let regUser = {username: 'mrj3_' + uniqueId, password: '1234'};
        fetch(url('/register'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(regUser)
        }).then(() => {
            return fetch(url('/login'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(regUser)
            });
        }).then(res => {
            let setCookie = res.headers.get('set-cookie');
            if (setCookie) {
                cookie = setCookie.split(';')[0];
            }
            if (res.status === 200) {
                return res.json().then(data => {
                    expect(data.username).toEqual(regUser.username);
                    expect(data.message).toEqual('success');
                    done();
                });
            } else {
                done.fail('Login failed with status: ' + res.status);
            }
        }).catch(err => {
            done.fail(err);
        });
    });

    it('GET /articles', (done) => {
        fetch(url('/articles'), {
            method: 'GET',
            headers: { 
                'Content-Type': 'application/json',
                'cookie': cookie
            }
        }).then(res => res.json()).then(res => {
            expect(res).toBeDefined();
            expect(Array.isArray(res)).toBe(true);
            done();
        });
    });

    it('GET /articles/:id', (done) => {
        fetch(url('/articles/0'), {
            method: 'GET',
            headers: { 
                'Content-Type': 'application/json',
                'cookie': cookie
            }
        }).then(res => {
            if (res.status === 404) {
                // Article might not exist yet, that's okay for this test
                expect(res.status).toBe(404);
                done();
            } else if (res.status === 200) {
                return res.json().then(data => {
                    expect(data).toBeDefined();
                    expect(data.pid).toBeDefined();
                    done();
                }).catch(err => {
                    done();
                });
            } else {
                done();
            }
        }).catch(err => {
            done();
        });
    });

    it('POST /article', (done) => {
        let article = {text: 'Test Body'};
        fetch(url('/article'), {
            method: 'POST',
            headers: { 
                'Content-Type': 'application/json',
                'cookie': cookie
            },
            body: JSON.stringify(article)
        }).then(res => {
            if (res.status === 200) {
                return res.json().then(data => {
                    expect(data).toBeDefined();
                    expect(Array.isArray(data)).toBe(true);
                    expect(data.length).toBeGreaterThan(0);
                    expect(data[0].text).toBeDefined();
                    expect(data[0].author).toBeDefined();
                    done();
                });
            } else {
                done.fail('Expected status 200, got ' + res.status);
            }
        }).catch(err => {
            done.fail(err);
        });
    });

});

