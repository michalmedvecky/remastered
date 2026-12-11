export function buildInfo(environment={}){
 const repository=environment.BUILD_REPOSITORY?.replace(/\.git$/,'').replace(/\/$/,''),commit=environment.BUILD_COMMIT;
 if(repository&&!/^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository))throw Error('BUILD_REPOSITORY must be a GitHub repository URL');
 if(commit&&!/^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(commit))throw Error('BUILD_COMMIT must be a complete lowercase Git commit');
 if(!!repository!==!!commit)throw Error('Supply BUILD_REPOSITORY and BUILD_COMMIT together');
 if(environment.RELEASE_BUILD==='true'&&!repository)throw Error('A release requires its actual GitHub repository and commit');
 return repository?{repository,commit,commitUrl:repository+'/commit/'+commit}:null;
}
export function buildFooter(info){return info?`<a href="${info.repository}" target="_blank" rel="noopener noreferrer">GitHub</a> · <a href="${info.commitUrl}" target="_blank" rel="noopener noreferrer">${info.commit.slice(0,12)}</a>`:'Zdrojový commit zatím není přiřazen.';}
