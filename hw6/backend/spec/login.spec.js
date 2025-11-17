/*
 * Test suite for articles
 */

const url = path => `http://localhost:3000${path}`;

describe('Validate Registration and Login functionality', () => {
    let cookie;

    it('register new user', (done) => {
        // Register user tim123
        let regUser = {username: 'tim123', password: '1234'};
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
                // User might already exist, that's okay
                return res.text().then(text => {
                    // Accept 400 as valid (user exists)
                    if (res.status === 400) {
                        console.log('User already exists, that\'s okay');
                        done();
                    } else {
                        // Try to parse as JSON for better error message
                        try {
                            const errorData = JSON.parse(text);
                            done.fail('Unexpected status: ' + res.status + ', error: ' + JSON.stringify(errorData));
                        } catch (e) {
                            done.fail('Unexpected status: ' + res.status + ', response: ' + text);
                        }
                    }
                });
            }
        }).catch(err => {
            done.fail(err);
        });
    });

    it('login user', (done) => {
        let loginUser = {username: 'tim123', password: '1234'};
        fetch(url('/login'), {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(loginUser)
        }).then(res => {
            let setCookie = res.headers.get('set-cookie');
            if (setCookie) {
                cookie = setCookie.split(';')[0];
            }
            if (res.status !== 200) {
                return res.text().then(text => {
                    try {
                        const errorData = JSON.parse(text);
                        done.fail('Login failed with status: ' + res.status + ', error: ' + JSON.stringify(errorData));
                    } catch (e) {
                        done.fail('Login failed with status: ' + res.status + ', response: ' + text);
                    }
                });
            }
            return res.json()
        }).then(res => {
            expect(res.username).toEqual('tim123');
            expect(res.message).toEqual('success');
            done();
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
            done();
        });
    });

});